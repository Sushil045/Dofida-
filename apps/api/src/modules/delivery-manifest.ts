import { z } from "zod";
import type { Tx } from "../platform/database.js";
import { ensure } from "../platform/errors.js";
import { uuid } from "./catalog.js";

export const deliveryItem = z.strictObject({
  versionId: uuid.transform(id => id.toLowerCase()),
  assetId: uuid.transform(id => id.toLowerCase()),
  label: z.string().min(1).max(150),
  format: z.string().min(1).max(40),
});

export async function collectDeliveryManifest<Item extends z.infer<typeof deliveryItem>>(
  tx: Tx, project: { id: string; active_scope_id: string | null }, items: Item[],
) {
  const { rowCount: pending } = await tx.query(
    "SELECT 1 FROM studio.revision_requests WHERE project_id=$1 AND state IN('open','acknowledged')", [project.id],
  );
  ensure(!pending, 409, "REVISION_PENDING", "Close the revision round before delivery");
  const { rows: [milestones] } = await tx.query<{ total: number; pending: number }>(
    `SELECT count(*)::int AS total, count(*) FILTER(WHERE state<>'completed')::int AS pending
     FROM studio.milestones WHERE scope_id=$1`, [project.active_scope_id],
  );
  ensure(milestones && milestones.total > 0 && milestones.pending === 0,
    409, "MILESTONES_PENDING", "Complete the active plan before delivery");
  const { rows: deliverables } = await tx.query<{ id: string; work_state: string; review_version_number: number }>(
    "SELECT id,work_state,review_version_number FROM studio.deliverables WHERE project_id=$1 ORDER BY id FOR UPDATE", [project.id],
  );
  ensure(deliverables.length && deliverables.every(row => row.work_state === "completed"),
    409, "APPROVAL_REQUIRED", "All deliverables require current client approval");
  ensure(new Set(items.map(item => item.assetId)).size === items.length,
    422, "DUPLICATE_ASSET", "Each delivery asset must be unique");
  const included = new Set<string>();
  const manifest = [];
  for (const item of [...items].sort((a,b) => a.assetId.localeCompare(b.assetId))) {
    const { rows: [file] } = await tx.query<{
      deliverable_id: string; number: number; checksum: string | null; state: string;
      clean_key: string | null; clean_version: string | null; size_bytes: string; role: string;
    }>(
      `SELECT v.deliverable_id,v.number,a.checksum,a.state,a.clean_key,a.size_bytes,
         a.metadata->>'cleanVersion' AS clean_version,va.role
       FROM studio.versions v JOIN studio.version_assets va ON va.version_id=v.id
       JOIN studio.assets a ON a.id=va.asset_id
       WHERE v.id=$1 AND a.id=$2 AND v.project_id=$3 AND v.published_at IS NOT NULL
         AND v.withdrawn_at IS NULL AND va.role IN('final','source') ORDER BY va.role LIMIT 1`,
      [item.versionId, item.assetId, project.id],
    );
    ensure(file?.state === "clean" && file.clean_key && file.checksum,
      422, "DELIVERY_ASSET_INVALID", "Choose clean final assets from this project");
    const { rows: [latest] } = await tx.query<{ id: string }>(
      `SELECT id FROM studio.versions WHERE deliverable_id=$1 AND published_at IS NOT NULL
       AND withdrawn_at IS NULL ORDER BY number DESC LIMIT 1`, [file.deliverable_id],
    );
    const { rows: [approval] } = await tx.query<{ id: string; decision: string }>(
      "SELECT id,decision FROM studio.approvals WHERE version_id=$1 ORDER BY created_at DESC,id DESC LIMIT 1", [item.versionId],
    );
    const deliverable = deliverables.find(row => row.id === file.deliverable_id);
    ensure(deliverable && file.number >= deliverable.review_version_number && latest?.id === item.versionId &&
      approval?.decision === "approved", 409, "APPROVAL_REQUIRED", "Deliver the latest approved version");
    if (file.role === "final") included.add(file.deliverable_id);
    manifest.push({
      ...item, checksum: file.checksum, cleanKey: file.clean_key, primaryVersion: file.clean_version,
      sizeBytes: Number(file.size_bytes), approvalId: approval.id,
    });
  }
  ensure(deliverables.every(row => included.has(row.id)),
    422, "DELIVERY_INCOMPLETE", "Include a final file for each deliverable");
  return manifest;
}
