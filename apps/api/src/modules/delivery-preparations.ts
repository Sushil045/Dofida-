import { z } from "zod";
import { Storage } from "../../../../packages/integrations/storage.js";
import { project, staff } from "../platform/access.js";
import { sha256 } from "../platform/crypto.js";
import type { Actor, Tx } from "../platform/database.js";
import { ensure } from "../platform/errors.js";
import type { Registry } from "../platform/http.js";
import { idempotentReplay, once } from "../platform/idempotency.js";
import { collectDeliveryManifest, deliveryItem } from "./delivery-manifest.js";
import { productionReadiness } from "./project-workspace.js";
import { audit } from "../platform/outbox.js";

const requestSchema = z.strictObject({
  expectedRevision: z.number().int().positive(),
  items: z.array(deliveryItem.extend({
    recoveryVersion: z.string().min(1).max(1024).regex(/^[^\x00-\x1f\x7f]+$/).refine(version => version !== "null"),
  })).min(1).max(300),
});
type PreparationResult = { id: string; manifestDigest: string; finalObligationId: string };

async function snapshot(tx: Tx, actor: Actor, projectId: string, input: z.infer<typeof requestSchema>) {
  const record = await project(tx, actor, projectId, "edit", true);
  ensure(record.revision === input.expectedRevision, 409, "STALE_REVISION", "Refresh the project");
  ensure(["in_review", "ready_for_delivery"].includes(record.status) && record.active_scope_id,
    409, "DELIVERY_NOT_READY", "The project must finish review before delivery preparation");
  ensure((await productionReadiness(tx, projectId)).ready,
    409, "DELIVERY_NOT_READY", "The brief and deposit must be verified before delivery preparation");
  const { rows: [schedule] } = await tx.query<{ id: string | null }>(
    "SELECT studio.delivery_final_obligation($1) AS id", [projectId],
  );
  ensure(schedule?.id, 409, "FINAL_PAYMENT_NOT_DUE", "This project has no pending final balance");
  const items = await collectDeliveryManifest(tx, record, input.items);
  ensure(items.every(item => item.primaryVersion && Number.isSafeInteger(item.sizeBytes) && item.sizeBytes > 0),
    409, "DELIVERY_VERSION_REQUIRED", "Every delivery file requires a verified primary storage version");
  return { projectId, projectRevision: input.expectedRevision, scopeId: record.active_scope_id as string,
    finalObligationId: schedule.id, items };
}

export function deliveryPreparationRoutes(registry: Registry) {
  registry.add("POST", "/staff/projects/:id/delivery-preparations", "staff", requestSchema, async (context, input) => {
    const actor = staff(context.actor, ["owner", "manager"]);
    const projectId = context.params.id!.toLowerCase();
    const operation = "prepare-delivery:" + projectId;
    const previous = await context.db.tx(actor, async tx => {
      await project(tx, actor, projectId, "edit");
      return idempotentReplay<PreparationResult>(tx, context.config.secret, actor.id, operation, context.key, input);
    });
    if (previous) return previous;
    const recovery = context.config.deliveryRecovery;
    ensure(recovery, 503, "RECOVERY_STORAGE_UNAVAILABLE", "Delivery recovery storage is not configured");
    const candidate = await context.db.tx(actor, tx => snapshot(tx, actor, projectId, input));
    const recoveryLocation = { bucket: recovery.bucket, region: recovery.region, endpoint: recovery.endpoint ?? null };
    const manifestDigest = sha256(JSON.stringify({ ...candidate, recovery: recoveryLocation }));
    const source = new Storage(context.config);
    const backup = new Storage({ ...context.config, storageMode: "s3", s3: recovery });
    const signal = AbortSignal.timeout(12_000);
    try {
      for (let index = 0; index < candidate.items.length; index += 8) {
        await Promise.all(candidate.items.slice(index, index + 8).map(async item => {
          const [original, copy] = await Promise.all([
            source.head(item.cleanKey, item.primaryVersion!, signal).catch(() => undefined),
            backup.head(item.cleanKey, item.recoveryVersion, signal).catch(() => undefined),
          ]);
          ensure(original && original.version === item.primaryVersion && original.checksum === item.checksum &&
            original.size === item.sizeBytes, 409, "DELIVERY_FILE_MISMATCH", "The primary delivery file could not be verified");
          ensure(copy && copy.version === item.recoveryVersion && copy.checksum === item.checksum &&
            copy.size === item.sizeBytes, 409, "RECOVERY_COPY_MISMATCH", "The recovery delivery file could not be verified");
        }));
      }
    } finally { source.close(); backup.close(); }
    return context.db.tx(actor, async tx => {
      await project(tx, actor, projectId, "edit");
      return once(tx, context.config.secret, actor.id, operation, context.key, input, async () => {
        const current = await snapshot(tx, actor, projectId, input);
        ensure(sha256(JSON.stringify({ ...current, recovery: recoveryLocation })) === manifestDigest,
          409, "DELIVERY_PREPARATION_STALE", "The delivery changed during recovery verification");
        const inserted = await tx.query<{ id: string; inserted: boolean }>(
          `WITH eligible AS MATERIALIZED (SELECT studio.delivery_final_obligation($1)=$2::uuid AS ready),
           recorded AS (
           INSERT INTO studio.delivery_preparations
           (project_id,final_obligation_id,scope_id,project_revision,manifest_digest,recovery_bucket,recovery_region,recovery_origin,items,prepared_by)
           SELECT $1,$2,$3::uuid,$4::integer,$5,$6,$7,$8,$9::jsonb,$10::uuid FROM eligible WHERE ready
           ON CONFLICT(project_id,manifest_digest) DO NOTHING RETURNING id
           )
           SELECT id,true AS inserted FROM recorded
           UNION ALL SELECT id,false FROM studio.delivery_preparations
           WHERE project_id=$1 AND manifest_digest=$5 AND (SELECT ready FROM eligible)
             AND NOT EXISTS (SELECT 1 FROM recorded)`,
          [projectId,current.finalObligationId,current.scopeId,current.projectRevision,manifestDigest,
            recovery.bucket,recovery.region,recovery.endpoint ?? null,JSON.stringify(current.items),actor.id],
        );
        const saved = inserted.rows[0];
        ensure(saved, 409, "DELIVERY_PREPARATION_STALE", "The delivery changed during recovery verification");
        if (saved.inserted) await audit(tx, actor.id, "delivery.prepared", saved.id, { manifestDigest });
        return { id: saved.id, manifestDigest, finalObligationId: current.finalObligationId };
      });
    });
  });
}
