import type { Registry } from "../platform/http.js";
import { staff } from "../platform/access.js";
import { empty } from "./catalog.js";

export function operationsHealthRoutes(registry: Registry) {
  registry.add("GET", "/staff/operations/health", "staff", empty, async c => {
    const actor = staff(c.actor, ["owner"]);
    return c.db.tx(actor, async tx => {
      const { rows: workers } = await tx.query(
        `SELECT lane,status,seen_at,seen_at<now()-interval '1 minute' AS stale
         FROM studio.worker_heartbeats ORDER BY lane`,
      );
      const { rows: queue } = await tx.query(
        `SELECT CASE WHEN type IN ('media.process','content.publish-media') THEN 'media'
                      WHEN type='mail' THEN 'mail' WHEN type='payment.reconcile' THEN 'billing'
                      ELSE 'other' END AS lane,
                count(*) FILTER (WHERE status='pending')::int AS pending,
                count(*) FILTER (WHERE status='processing')::int AS processing,
                count(*) FILTER (WHERE status='failed')::int AS failed,
                extract(epoch FROM now()-min(next_at) FILTER (
                  WHERE status='pending' AND next_at<=now()))::int AS oldest_due_seconds
         FROM studio.outbox WHERE status<>'complete' GROUP BY 1 ORDER BY 1`,
      );
      return { workers, queue };
    });
  });
}
