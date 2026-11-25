import { z } from "zod";
import type { Registry } from "../platform/http.js";
import { user } from "../platform/access.js";
import { ensure } from "../platform/errors.js";
import { empty } from "./catalog.js";

export function privacyRequestRoutes(registry: Registry) {
  registry.add("GET", "/account/privacy-requests", "user", empty, async c => {
    const actor = user(c.actor);
    ensure(actor.role === "customer" && !actor.projectId, 403, "FORBIDDEN", "A customer account is required");
    return c.db.tx(actor, async tx => (await tx.query(
      "SELECT id,kind,created_at,resolved_at FROM studio.privacy_requests WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 50",
      [actor.id],
    )).rows);
  });
  registry.add("POST", "/account/privacy-requests", "user", z.strictObject({
    kind: z.enum(["access","correction","erasure"]),
  }), async (c, input) => {
    const actor = user(c.actor);
    ensure(actor.role === "customer" && !actor.projectId, 403, "FORBIDDEN", "A customer account is required");
    return c.db.tx(actor, async tx => {
      const { rows: [created] } = await tx.query(
        `INSERT INTO studio.privacy_requests(user_id,kind) VALUES($1,$2)
         ON CONFLICT(user_id,kind) WHERE resolved_at IS NULL DO NOTHING RETURNING id,kind,created_at`,
        [actor.id,input.kind],
      );
      const receipt = created ?? (await tx.query(
        "SELECT id,kind,created_at FROM studio.privacy_requests WHERE user_id=$1 AND kind=$2 AND resolved_at IS NULL",
        [actor.id,input.kind],
      )).rows[0];
      ensure(receipt, 409, "PRIVACY_REQUEST_CHANGED", "Refresh and try again");
      return { ...receipt, status: "received" };
    });
  });
}
