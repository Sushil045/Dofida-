import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import type { Database } from "../../api/src/platform/database.js";
import { ensure } from "../../api/src/platform/errors.js";
import type { Storage } from "../../../packages/integrations/storage.js";
import { projectTransaction } from "./media.js";

export async function preparePublicMedia(
  db: Database, storage: Storage, job: { projectId: string; publicMediaId: string },
) {
  const pending = await projectTransaction(db, job.projectId, async tx => {
    const row = (await tx.query(
      `SELECT m.width,m.revoked_at,m.preview_checksum,v.key,v.checksum,v.metadata->>'storageVersion' AS storage_version
       FROM studio.public_media m JOIN studio.assets a ON a.id=m.asset_id AND a.project_id=m.project_id
       JOIN studio.asset_variants v ON v.asset_id=a.id AND v.project_id=a.project_id
       WHERE m.id=$1 AND m.project_id=$2 AND a.state='clean' AND a.kind='image'
         AND v.kind='preview' AND v.metadata->>'mime'='image/jpeg'`,
      [job.publicMediaId, job.projectId],
    )).rows[0];
    ensure(row && row.checksum === row.preview_checksum, 409, "PUBLIC_MEDIA_SOURCE", "The approved preview is unavailable");
    return row;
  });
  if (pending.revoked_at || pending.width) return;

  const dir = await mkdtemp(join(tmpdir(), "dofida-public-media-"));
  try {
    const input = join(dir, "preview.jpg");
    const { checksum } = await storage.toFile(pending.key, input, 8 * 1024 * 1024, pending.storage_version ?? undefined);
    ensure(checksum === pending.preview_checksum, 422, "PUBLIC_MEDIA_CHECKSUM", "The approved preview bytes have changed");
    const options = { limitInputPixels: 4_000_000, failOn: "error" as const };
    const metadata = await sharp(input, options).metadata();
    ensure(metadata.format === "jpeg" && !metadata.pages, 422, "PUBLIC_MEDIA_FORMAT", "Only single-frame JPEG previews may be published");
    const { data, info } = await sharp(input, options)
      .rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82, progressive: true }).toBuffer({ resolveWithObject: true });
    ensure(data.length <= 2 * 1024 * 1024, 422, "PUBLIC_MEDIA_SIZE", "The public derivative exceeds its limit");
    await projectTransaction(db, job.projectId, async tx => {
      await tx.query(
        `UPDATE studio.public_media SET jpeg=$3,width=$4,height=$5
         WHERE id=$1 AND project_id=$2 AND revoked_at IS NULL AND width IS NULL`,
        [job.publicMediaId, job.projectId, data, info.width, info.height],
      );
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
