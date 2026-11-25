import { z } from "zod";
import { pinOrganization, recent, staff, user } from "../platform/access.js";
import { digest, token } from "../platform/crypto.js";
import { ensure, missing } from "../platform/errors.js";
import type { Registry } from "../platform/http.js";
import { sendMail } from "./identity.js";

const empty = z.strictObject({});
const label = z.string().trim().min(1).max(120);
const purpose = z.string().trim().min(10).max(500);

export function organizationRoutes(r: Registry) {
  r.add("GET", "/organizations", "user", empty, async (c) =>
    c.db.tx(
      user(c.actor),
      async (tx) =>
        (
          await tx.query(
            "SELECT id,name,project_visibility FROM studio.clients ORDER BY name,id LIMIT 100",
          )
        ).rows,
    ),
  );
  r.add(
    "POST",
    "/organizations",
    "user",
    z.strictObject({ name: label }),
    async (c, d) =>
      c.db.tx(user(c.actor), async (tx) => {
        const { rows } = await tx.query(
          "SELECT studio.bootstrap_organization($1) AS id",
          [d.name],
        );
        ensure(
          rows[0].id,
          403,
          "FORBIDDEN",
          "Organization creation is unavailable",
        );
        return rows[0];
      }),
  );
  r.add(
    "PATCH",
    "/organizations/:id/visibility",
    "user",
    z.strictObject({
      visibility: z.enum(["assigned", "organization"]),
    }),
    async (c, d) =>
      c.db.tx(user(c.actor), async (tx) => {
        const { rows } = await tx.query(
          "SELECT studio.set_project_visibility($1,$2) AS changed",
          [c.params.id, d.visibility],
        );
        if (!rows[0].changed) throw missing();
        return { changed: true };
      }),
  );
  r.add("GET", "/organizations/:id/brands", "user", empty, async (c) =>
    c.db.tx(user(c.actor), async (tx) => {
      const organization = (
        await tx.query("SELECT id FROM studio.clients WHERE id=$1", [
          c.params.id,
        ])
      ).rows[0];
      if (!organization) throw missing();
      await pinOrganization(tx, organization.id);
      return (
        await tx.query(
          "SELECT id,name FROM studio.brands WHERE client_id=$1 ORDER BY name,id LIMIT 100",
          [c.params.id],
        )
      ).rows;
    }),
  );
  r.add(
    "POST",
    "/organizations/:id/brands",
    "user",
    z.strictObject({ name: label }),
    async (c, d) =>
      c.db.tx(user(c.actor), async (tx) => {
        if (
          (await tx.query("SELECT studio.org_role($1) AS role", [c.params.id]))
            .rows[0].role !== "buyer"
        )
          throw missing();
        return (
          await tx.query(
            "INSERT INTO studio.brands(client_id,name) VALUES($1,$2) RETURNING id,name",
            [c.params.id, d.name],
          )
        ).rows[0];
      }),
  );
  r.add(
    "PATCH",
    "/projects/:id/brand",
    "user",
    z.strictObject({ brandId: z.uuid().nullable() }),
    async (c, d) =>
      c.db.tx(user(c.actor), async (tx) => {
        const result = await tx.query(
          `UPDATE studio.projects p SET brand_id=$2
        WHERE p.id=$1 AND studio.org_role(p.client_id)='buyer'
          AND ($2::uuid IS NULL OR EXISTS (SELECT 1 FROM studio.brands b WHERE b.id=$2 AND b.client_id=p.client_id))
        RETURNING p.id,p.brand_id`,
          [c.params.id, d.brandId],
        );
        if (!result.rows[0]) throw missing();
        return result.rows[0];
      }),
  );
  r.add(
    "POST",
    "/organizations/:id/invitations",
    "user",
    z.strictObject({
      email: z.email().max(254),
      role: z.enum(["editor", "approver", "viewer", "billing"]),
    }),
    async (c, d) =>
      c.db.tx(user(c.actor), async (tx) => {
        const proof = token();
        const { rows } = await tx.query(
          "SELECT studio.issue_client_invite($1,$2,$3,$4) AS id",
          [c.params.id, d.email, d.role, digest(c.config.secret, proof)],
        );
        if (!rows[0].id) throw missing();
        await sendMail(
          tx,
          c,
          {
            to: d.email,
            subject: "Dofida organization invitation",
            text:
              "Sign in with this email and use your organization invitation code: " +
              proof,
            invitation: proof,
          },
          "client-invite:" + rows[0].id,
          10080,
        );
        return { id: rows[0].id };
      }),
  );
  r.add(
    "POST",
    "/organizations/invitations/accept",
    "user",
    z.strictObject({
      invitation: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    }),
    async (c, d) =>
      c.db.tx(user(c.actor), async (tx) => {
        const { rows } = await tx.query(
          "SELECT studio.accept_client_invite($1) AS id",
          [digest(c.config.secret, d.invitation)],
        );
        if (!rows[0].id) throw missing();
        return { organizationId: rows[0].id };
      }),
  );
  r.add(
    "DELETE",
    "/organizations/:id/members/:userId",
    "user",
    empty,
    async (c) =>
      c.db.tx(user(c.actor), async (tx) => {
        const { rows } = await tx.query(
          "SELECT studio.revoke_client_member($1,$2) AS revoked",
          [c.params.id, c.params.userId],
        );
        if (!rows[0].revoked) throw missing();
        return { revoked: true };
      }),
  );
  r.add(
    "POST",
    "/staff/organizations/:id/inspect",
    "staff",
    z.strictObject({ purpose }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "support"]);
      recent(a);
      return c.db.tx(a, async (tx) => {
        const { rows } = await tx.query(
          "SELECT * FROM studio.inspect_organization($1,$2)",
          [c.params.id, d.purpose],
        );
        if (!rows[0]) throw missing();
        return rows[0];
      });
    },
  );
  r.add(
    "PUT",
    "/staff/organizations/:id/support/:userId",
    "staff",
    z.strictObject({
      minutes: z.number().int().min(0).max(60),
      purpose,
    }),
    async (c, d) => {
      const a = staff(c.actor, ["owner"]);
      recent(a);
      return c.db.tx(a, async (tx) => {
        const { rows } = await tx.query(
          "SELECT studio.set_support_access($1,$2,$3,$4) AS changed",
          [c.params.id, c.params.userId, d.minutes, d.purpose],
        );
        if (!rows[0].changed) throw missing();
        return { changed: true };
      });
    },
  );
  r.add(
    "PUT",
    "/staff/organizations/:id/access/:userId",
    "staff",
    z.strictObject({ active: z.boolean(), purpose }),
    async (c, d) => {
      const a = staff(c.actor, ["owner"]);
      recent(a);
      return c.db.tx(a, async (tx) => {
        const { rows } = await tx.query(
          "SELECT studio.set_staff_organization($1,$2,$3,$4) AS changed",
          [c.params.id, c.params.userId, d.active, d.purpose],
        );
        if (!rows[0].changed) throw missing();
        return { changed: true };
      });
    },
  );
}
