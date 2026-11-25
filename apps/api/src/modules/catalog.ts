import { z } from "zod";
import type { Registry } from "../platform/http.js";
import { staff, user, buyerClient } from "../platform/access.js";
import { minorAmount } from "../platform/config.js";
import { ensure, missing } from "../platform/errors.js";
import { audit } from "../platform/outbox.js";

export const uuid = z.uuid();
export const empty = z.strictObject({});
export const money = z.string().regex(/^(0|[1-9][0-9]{0,18})$/);
export const scopeSchema = z.strictObject({
  deliverables: z
    .array(
      z.strictObject({
        title: z.string().min(1).max(200),
        kind: z.enum(["image", "video", "design", "document"]),
      }),
    )
    .min(1)
    .max(100),
  includedRevisions: z.number().int().min(0).max(100),
  turnaroundDays: z.number().int().min(1).max(365),
  briefTemplateId: uuid.optional(),
});
const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(120);

export function catalogRoutes(r: Registry) {
  r.add(
    "GET",
    "/services",
    "public",
    empty,
    async (c) =>
      (
        await c.db.pool.query(
          `SELECT id,slug,title,description,metadata FROM studio.services WHERE status='published' ORDER BY title LIMIT 100`,
        )
      ).rows,
  );
  r.add("GET", "/services/:slug", "public", empty, async (c) => {
    const row = (
      await c.db.pool.query(
        `SELECT id,slug,title,description,metadata FROM studio.services WHERE slug=$1 AND status='published'`,
        [c.params.slug],
      )
    ).rows[0];
    if (!row) throw missing();
    return row;
  });
  r.add("GET", "/packages/:id", "public", empty, async (c) => {
    const row = (
      await c.db.pool.query(
        `SELECT p.id,p.title,p.slug,v.id AS revision_id,v.currency,v.scope,
          CASE WHEN v.amount_minor > 0 AND v.tax_basis_points IS NOT NULL THEN v.amount_minor END AS amount_minor,
          (coalesce(v.amount_minor > 0, false) AND v.tax_basis_points IS NOT NULL) AS pricing_configured
          FROM studio.packages p JOIN studio.package_revisions v ON v.package_id=p.id
          JOIN studio.services s ON p.service_id=s.id
          WHERE p.id=$1 AND p.status='published' AND s.status='published' AND v.published
          ORDER BY v.number DESC LIMIT 1`,
        [c.params.id],
      )
    ).rows[0];
    if (!row) throw missing();
    return row;
  });
  r.add(
    "POST",
    "/staff/services",
    "staff",
    z.strictObject({
      slug,
      title: z.string().min(1).max(200),
      description: z.string().min(1).max(10000),
      status: z.enum(["draft", "published", "paused"]),
      metadata: z.record(z.string(), z.unknown()).optional(),
    }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(a, async (tx) => {
        const row = (
          await tx.query(
            `INSERT INTO studio.services(slug,title,description,status,metadata) VALUES($1,$2,$3,$4,$5) RETURNING *`,
            [d.slug, d.title, d.description, d.status, d.metadata ?? {}],
          )
        ).rows[0];
        await audit(tx, a.id, "service.created", row.id);
        return row;
      });
    },
  );
  r.add(
    "POST",
    "/staff/packages",
    "staff",
    z.strictObject({
      serviceId: uuid,
      slug,
      title: z.string().min(1).max(200),
      status: z.enum(["draft", "published", "paused"]),
    }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(
        a,
        async (tx) =>
          (
            await tx.query(
              "INSERT INTO studio.packages(service_id,slug,title,status) VALUES($1,$2,$3,$4) RETURNING *",
              [d.serviceId, d.slug, d.title, d.status],
            )
          ).rows[0],
      );
    },
  );
  r.add(
    "POST",
    "/staff/packages/:id/revisions",
    "staff",
    z.strictObject({
      currency: z.string().regex(/^[A-Z]{3}$/),
      amountMinor: money.nullable(),
      taxBasisPoints: z.number().int().min(0).max(10000).nullable(),
      scope: scopeSchema,
      options: z
        .array(z.strictObject({ code: slug, amountMinor: money }))
        .max(30)
        .default([]),
      published: z.boolean().default(false),
    }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      if (d.amountMinor !== null) minorAmount(d.amountMinor);
      for (const item of d.options) minorAmount(item.amountMinor);
      ensure(
        new Set(d.options.map((o: any) => o.code)).size === d.options.length,
        400,
        "DUPLICATE_OPTION",
        "Option codes must be unique",
      );
      return c.db.tx(a, async (tx) => {
        ensure(
          (
            await tx.query(
              "SELECT id FROM studio.packages WHERE id=$1 FOR UPDATE",
              [c.params.id],
            )
          ).rowCount,
          404,
          "NOT_FOUND",
          "Package not found",
        );
        const row = (
          await tx.query(
            `INSERT INTO studio.package_revisions(package_id,number,currency,amount_minor,tax_basis_points,scope,options,brief_template_id,published) SELECT $1,coalesce(max(number),0)+1,$2,$3,$4,$5,$6,$7,$8 FROM studio.package_revisions WHERE package_id=$1 RETURNING *`,
            [
              c.params.id,
              d.currency,
              d.amountMinor,
              d.taxBasisPoints,
              JSON.stringify(d.scope),
              JSON.stringify(d.options),
              d.scope.briefTemplateId ?? null,
              d.published,
            ],
          )
        ).rows[0];
        await audit(tx, a.id, "package.revision", row.id);
        return row;
      });
    },
  );
  r.add(
    "POST",
    "/staff/brief-templates",
    "staff",
    z.strictObject({
      serviceId: uuid,
      fields: z
        .array(
          z.strictObject({
            id: slug,
            label: z.string().min(1).max(200),
            type: z.enum(["text", "number", "choice", "upload"]),
            required: z.boolean(),
            options: z.array(z.string().max(200)).max(30).optional(),
          }),
        )
        .max(60),
    }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      ensure(
        new Set(d.fields.map((f: any) => f.id)).size === d.fields.length,
        400,
        "DUPLICATE_FIELD",
        "Fields must have unique identifiers",
      );
      return c.db.tx(a, async (tx) => {
        await tx.query(
          "SELECT id FROM studio.services WHERE id=$1 FOR UPDATE",
          [d.serviceId],
        );
        return (
          await tx.query(
            `INSERT INTO studio.brief_templates(service_id,number,schema) SELECT $1,coalesce(max(number),0)+1,$2 FROM studio.brief_templates WHERE service_id=$1 RETURNING *`,
            [d.serviceId, JSON.stringify({ fields: d.fields })],
          )
        ).rows[0];
      });
    },
  );
  r.add(
    "POST",
    "/checkout/intents",
    "user",
    z.strictObject({
      packageRevisionId: uuid,
      clientId: uuid.optional(),
      quantity: z.number().int().min(1).max(100),
      currency: z.string().regex(/^[A-Z]{3}$/),
      optionCodes: z.array(z.string().max(120)).max(30),
    }),
    async (c, d) => {
      const a = user(c.actor);
      return c.db.tx(a, async (tx) => {
        const clientId = await buyerClient(tx, a, d.clientId);
        const revision = (
          await tx.query(
            `SELECT v.*,p.title FROM studio.package_revisions v JOIN studio.packages p ON p.id=v.package_id JOIN studio.services s ON s.id=p.service_id WHERE v.id=$1 AND v.published AND p.status='published' AND s.status='published' AND v.number=(SELECT max(number) FROM studio.package_revisions WHERE package_id=p.id AND published)`,
            [d.packageRevisionId],
          )
        ).rows[0];
        if (!revision) throw missing();
        ensure(
          revision.amount_minor !== null &&
            minorAmount(revision.amount_minor) > 0n &&
            revision.tax_basis_points !== null,
          409,
          "PRICING_NOT_CONFIGURED",
          "Final pricing is not configured",
        );
        ensure(
          revision.currency === d.currency,
          422,
          "CURRENCY_MISMATCH",
          "Choose the package currency",
        );
        ensure(
          new Set(d.optionCodes).size === d.optionCodes.length,
          422,
          "DUPLICATE_OPTION",
          "Choose each option once",
        );
        let unit = minorAmount(revision.amount_minor);
        for (const code of d.optionCodes) {
          const option = revision.options.find((o: any) => o.code === code);
          ensure(option, 422, "INVALID_OPTION", "An option is unavailable");
          unit += minorAmount(option.amountMinor);
        }
        const subtotal = unit * BigInt(d.quantity),
          tax = (subtotal * BigInt(revision.tax_basis_points) + 5000n) / 10000n,
          total = subtotal + tax;
        minorAmount(total.toString());
        const snapshot = {
          title: revision.title,
          scope: revision.scope,
          packageRevisionId: revision.id,
          quantity: d.quantity,
          options: d.optionCodes,
        };
        return (
          await tx.query(
            `INSERT INTO studio.checkout_intents(user_id,client_id,package_revision_id,quantity,selection,snapshot,currency,subtotal_minor,tax_minor,total_minor,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now()+interval '15 minutes') RETURNING id,currency,subtotal_minor,tax_minor,total_minor,expires_at`,
            [
              a.id,
              clientId,
              revision.id,
              d.quantity,
              JSON.stringify(d.optionCodes),
              JSON.stringify(snapshot),
              d.currency,
              subtotal.toString(),
              tax.toString(),
              total.toString(),
            ],
          )
        ).rows[0];
      });
    },
  );
}
