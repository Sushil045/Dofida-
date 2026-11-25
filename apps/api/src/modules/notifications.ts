import { z } from "zod";
import type { Registry } from "../platform/http.js";
import { user } from "../platform/access.js";
import { ensure, missing } from "../platform/errors.js";
import { empty } from "./catalog.js";

export function notificationRoutes(r: Registry) {
  r.add("GET", "/notifications", "user", empty, async c => {
    const actor = user(c.actor);
    ensure(!actor.projectId, 403, "FORBIDDEN", "Account access is required");
    return c.db.tx(actor, async tx => (await tx.query(
      `SELECT release_id, project_id, created_at, read_at
       FROM studio.delivery_notices ORDER BY created_at DESC,release_id LIMIT 50`,
    )).rows.map(row => ({ ...row, kind: "delivery_ready", href: "/live" })));
  });
  r.add("POST", "/notifications/:id/read", "user", empty, async c => {
    const actor = user(c.actor);
    return c.db.tx(actor, async tx => {
      const { rowCount } = await tx.query(
        "UPDATE studio.delivery_notices SET read_at=coalesce(read_at,now()) WHERE release_id=$1",
        [c.params.id],
      );
      if (!rowCount) throw missing();
      return { read: true };
    });
  });
  r.add("GET", "/notification-preferences", "user", empty, async c => {
    const actor = user(c.actor);
    ensure(!actor.projectId, 403, "FORBIDDEN", "Account access is required");
    return c.db.tx(actor, async tx => (await tx.query(
      "SELECT marketing_email,marketing_whatsapp FROM studio.notification_preferences WHERE user_id=$1", [actor.id],
    )).rows[0] ?? { marketing_email: false, marketing_whatsapp: false });
  });
  r.add("PUT", "/notification-preferences", "user", z.strictObject({
    marketing_email: z.boolean(), marketing_whatsapp: z.boolean(),
  }), async (c, input) => {
    const actor = user(c.actor);
    ensure(!actor.projectId, 403, "FORBIDDEN", "Account access is required");
    return c.db.tx(actor, async tx => (await tx.query(
      `INSERT INTO studio.notification_preferences(user_id,marketing_email,marketing_whatsapp)
       VALUES($1,$2,$3) ON CONFLICT(user_id) DO UPDATE
       SET marketing_email=EXCLUDED.marketing_email,marketing_whatsapp=EXCLUDED.marketing_whatsapp
       RETURNING marketing_email,marketing_whatsapp`,
      [actor.id, input.marketing_email, input.marketing_whatsapp],
    )).rows[0]);
  });
}
