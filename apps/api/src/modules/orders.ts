import { z } from "zod";
import type { Registry, Context } from "../platform/http.js";
import type { Tx, Actor } from "../platform/database.js";
import { user, staff, buyerClient, pinOrganization, project } from "../platform/access.js";
import { once } from "../platform/idempotency.js";
import { ensure, missing } from "../platform/errors.js";
import { minorAmount } from "../platform/config.js";
import { acceptEnquiry, enquiryFields } from "./enquiries.js";
import { audit } from "../platform/outbox.js";
import { digest, sha256, token } from "../platform/crypto.js";
import { sendMail } from "./identity.js";
import { recordProjectActivity } from "./project-workspace.js";
import { empty, uuid, scopeSchema, money } from "./catalog.js";

export async function createTracking(
  tx: Tx,
  c: Context,
  projectId: string,
  email: string,
  key: string,
  rotateLegacy = false,
) {
  const { rows: [projectRef] } = await tx.query("SELECT tracking_reference FROM studio.projects WHERE id=$1", [projectId]);
  if (c.config.supabase && !rotateLegacy) {
    await sendMail(tx,c,{to:email,subject:"Your Dofida project reference",
      text:"Your project reference is " + projectRef.tracking_reference + ". Sign in to Dofida Live to see the project."},key,30);
    return;
  }
  await tx.query(
    "UPDATE studio.tracking_grants SET revoked_at=now() WHERE project_id=$1 AND revoked_at IS NULL",
    [projectId],
  );
  const code = "TRK_" + token();
  await tx.query(
    `INSERT INTO studio.tracking_grants(project_id,code_digest,expires_at) VALUES($1,$2,now()+interval '90 days')`,
    [projectId, digest(c.config.secret, code)],
  );
  await sendMail(
    tx,
    c,
    {
      to: email,
      subject: "Your creative project is ready to track",
      text: `Your project reference is ${projectRef.tracking_reference}. The separate tracking code ${code} opens a limited summary. Sign in to Dofida Live for private project access.`,
      trackingCode: code,
    },
    key,
    30,
  );
}
async function materialize(
  tx: Tx,
  c: Context,
  a: Actor,
  source: {
    clientId: string;
    intentId?: string;
    quoteId?: string;
    currency: string;
    subtotal: string;
    tax: string;
    total: string;
    scope: any;
    title: string;
    quantity: number;
    packageId?: string;
    changeProject?: string;
    depositMinor?: string;
    quoteAcceptance?: { terms: unknown; termsHash: string | null; keyDigest: string };
  },
) {
  const scope = scopeSchema.parse(source.scope);
  ensure(
    scope.deliverables.length * source.quantity <= 100,
    422,
    "SCOPE_TOO_LARGE",
    "A project supports at most 100 deliverables",
  );
  const order = (
    await tx.query(
      `INSERT INTO studio.orders(client_id,buyer_id,intent_id,quote_revision_id,currency,subtotal_minor,tax_minor,total_minor,policy) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,number,currency,total_minor`,
      [
        source.clientId,
        a.id,
        source.intentId ?? null,
        source.quoteId ?? null,
        source.currency,
        source.subtotal,
        source.tax,
        source.total,
        JSON.stringify({
          paymentBeforeStart: true,
          paymentBeforeDelivery: true,
          revisionPolicy: scope.includedRevisions,
          ...(source.quoteAcceptance && { quoteAcceptance: source.quoteAcceptance }),
        }),
      ],
    )
  ).rows[0];
  const item = (
    await tx.query(
      `INSERT INTO studio.order_items(order_id,purpose,package_revision_id,quantity,scope,amount_minor) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
      [
        order.id,
        source.changeProject ? "change" : "initial",
        source.packageId ?? null,
        source.quantity,
        JSON.stringify(scope),
        source.subtotal,
      ],
    )
  ).rows[0];
  const total = minorAmount(source.total);
  const deposit = source.depositMinor === undefined ? undefined : minorAmount(source.depositMinor);
  if (deposit === undefined) {
    await tx.query(
      "INSERT INTO studio.payment_obligations(order_id,amount_minor,status) VALUES($1,$2,$3)",
      [order.id, source.total, total === 0n ? "satisfied" : "pending"],
    );
  } else {
    ensure(!source.changeProject && deposit > 0n && deposit < total, 422, "INVALID_DEPOSIT", "Deposit must be less than the initial order total");
    await tx.query(
      "INSERT INTO studio.payment_obligations(order_id,amount_minor,kind) VALUES($1,$2,'deposit'),($1,$3,'final')",
      [order.id, deposit.toString(), (total - deposit).toString()],
    );
  }
  let projectId: string;
  if (source.changeProject) {
    const p = await project(tx, a, source.changeProject);
    ensure(
      p.client_id === source.clientId,
      403,
      "WRONG_CUSTOMER",
      "A change quote must belong to this customer",
    );
    const scopeRow = (
      await tx.query(
        `INSERT INTO studio.scope_revisions(project_id,number,reason) SELECT $1,coalesce(max(number),0)+1,$2 FROM studio.scope_revisions WHERE project_id=$1 RETURNING id`,
        [p.id, "Accepted change quote " + source.quoteId],
      )
    ).rows[0];
    await tx.query(
      `INSERT INTO studio.project_change_orders(project_id,order_item_id,scope_id,entitlement_delta) VALUES($1,$2,$3,$4)`,
      [p.id, item.id, scopeRow.id, scope.includedRevisions],
    );
    projectId = p.id;
  } else {
    const p = (
      await tx.query(
        `INSERT INTO studio.projects(client_id,order_item_id,title) VALUES($1,$2,$3) RETURNING id`,
        [source.clientId, item.id, source.title],
      )
    ).rows[0];
    projectId = p.id;
    await tx.query(
      "INSERT INTO studio.brief_submissions(project_id,template_id) VALUES($1,$2)",
      [projectId, scope.briefTemplateId ?? null],
    );
    await tx.query(
      "INSERT INTO studio.revision_entitlements(project_id,included) VALUES($1,$2)",
      [projectId, scope.includedRevisions],
    );
    let position = 0;
    for (let q = 0; q < source.quantity; q++)
      for (const d of scope.deliverables)
        await tx.query(
          "INSERT INTO studio.deliverables(project_id,title,kind,position) VALUES($1,$2,$3,$4)",
          [
            projectId,
            d.title + (source.quantity > 1 ? " " + (q + 1) : ""),
            d.kind,
            position++,
          ],
        );
    const buyer = (
      await tx.query("SELECT email FROM studio.users WHERE id=$1", [a.id])
    ).rows[0];
    await createTracking(
      tx,
      c,
      projectId,
      buyer.email,
      "tracking:" + projectId,
    );
  }
  await audit(
    tx,
    a.id,
    source.changeProject ? "change_order.created" : "order.created",
    order.id,
  );
  return { ...order, projectIds: [projectId] };
}

export function orderRoutes(r: Registry) {
  r.add(
    "POST",
    "/orders",
    "user",
    z.strictObject({ intentId: uuid }),
    async (c, d) => {
      const a = user(c.actor);
      ensure(!a.projectId,403,'FORBIDDEN','Tracking access cannot purchase');
      return c.db.tx(a, async (tx) => {
          const intent = (
            await tx.query(
              "SELECT * FROM studio.checkout_intents WHERE id=$1 FOR UPDATE",
              [d.intentId],
            )
          ).rows[0];
          ensure(
            intent && intent.user_id === a.id,
            404,
            "NOT_FOUND",
            "Checkout not found",
          );
          await buyerClient(tx, a, intent.client_id);
          return once(tx, c.config.secret, a.id, "order", c.key, d, async () => {
          ensure(
            !intent.consumed_at && new Date(intent.expires_at) > new Date(),
            409,
            "CHECKOUT_EXPIRED",
            "Create a fresh checkout",
          );
          const billableOffer = await tx.query(
            `SELECT 1 FROM studio.package_revisions v
             JOIN studio.packages p ON p.id=v.package_id
             JOIN studio.services s ON s.id=p.service_id
             WHERE v.id=$1 AND v.published AND v.amount_minor > 0 AND v.tax_basis_points IS NOT NULL
             AND p.status='published' AND s.status='published'
             FOR SHARE OF v, p, s`,
            [intent.package_revision_id],
          );
          ensure(
            billableOffer.rowCount && minorAmount(intent.total_minor) > 0n,
            409,
            "OFFER_UNAVAILABLE",
            "This package is no longer available for purchase",
          );
          const result = await materialize(tx, c, a, {
            clientId: intent.client_id,
            intentId: intent.id,
            currency: intent.currency,
            subtotal: intent.subtotal_minor,
            tax: intent.tax_minor,
            total: intent.total_minor,
            scope: intent.snapshot.scope,
            title: intent.snapshot.title,
            quantity: intent.quantity,
            packageId: intent.package_revision_id,
          });
          await tx.query(
            "UPDATE studio.checkout_intents SET consumed_at=now() WHERE id=$1",
            [intent.id],
          );
          return result;
        });
      });
    },
  );
  r.add("GET", "/orders", "user", empty, async (c) => {
    const a = user(c.actor);
    ensure(
      !a.projectId,
      403,
      "FORBIDDEN",
      "Project access does not include order history",
    );
    return c.db.tx(
      a,
      async (tx) =>
        (
          await tx.query(
            "SELECT id,number,status,currency,total_minor,created_at FROM studio.orders ORDER BY created_at DESC,id LIMIT 100",
          )
        ).rows,
    );
  });
  r.add("GET", "/orders/:id", "user", empty, async (c) => {
    const a = user(c.actor);
    return c.db.tx(a, async (tx) => {
      const order = (
        await tx.query("SELECT * FROM studio.orders WHERE id=$1", [c.params.id])
      ).rows[0];
      if (!order) throw missing();
      await pinOrganization(tx,order.client_id);
      const items = (
        await tx.query(
          "SELECT id,purpose,quantity,scope,amount_minor FROM studio.order_items WHERE order_id=$1",
          [order.id],
        )
      ).rows;
      const obligations = (
        await tx.query(
          "SELECT id,kind,amount_minor,captured_minor,status FROM studio.payment_obligations WHERE order_id=$1 ORDER BY CASE kind WHEN 'deposit' THEN 0 ELSE 1 END,id",
          [order.id],
        )
      ).rows;
      return { ...order, items, obligations };
    });
  });
  r.add(
    "POST",
    "/orders/:id/cancel",
    "user",
    z.strictObject({ reason: z.string().min(1).max(1000) }),
    async (c, d) => {
      const a = user(c.actor);
      return c.db.tx(a, async (tx) => {
        const row = (
          await tx.query("SELECT * FROM studio.orders WHERE id=$1 FOR UPDATE", [
            c.params.id,
          ])
        ).rows[0];
        if (!row) throw missing();
        await buyerClient(tx, a, row.client_id);
        const payments = await tx.query(
          `SELECT 1 FROM studio.payment_obligations o LEFT JOIN studio.payment_attempts a ON a.obligation_id=o.id WHERE o.order_id=$1 AND (o.captured_minor>0 OR a.status IN('pending','active','unknown'))`,
          [row.id],
        );
        ensure(
          !payments.rowCount,
          409,
          "CANCELLATION_REVIEW_REQUIRED",
          "Contact the studio to review payment and cancellation",
        );
        ensure(
          !(
            await tx.query(
              `SELECT 1 FROM studio.projects p JOIN studio.order_items i ON p.order_item_id=i.id WHERE i.order_id=$1 AND p.status<>'awaiting_requirements'`,
              [row.id],
            )
          ).rowCount,
          409,
          "CANCELLATION_REVIEW_REQUIRED",
          "Work has started; contact the studio",
        );
        await tx.query(
          `UPDATE studio.orders SET status='cancelled' WHERE id=$1`,
          [row.id],
        );
        const cancelled = await tx.query(
          `UPDATE studio.projects SET status='cancelled',revision=revision+1,updated_at=now()
            WHERE order_item_id IN(SELECT id FROM studio.order_items WHERE order_id=$1) RETURNING id`,
          [row.id],
        );
        for (const item of cancelled.rows) await recordProjectActivity(tx,item.id,"order_cancelled");
        await tx.query(
          `UPDATE studio.project_change_orders SET status='cancelled' WHERE order_item_id IN(SELECT id FROM studio.order_items WHERE order_id=$1) AND status='pending'`,
          [row.id],
        );
        await audit(tx, a.id, "order.cancelled", row.id, { reason: d.reason });
        return { cancelled: true };
      });
    },
  );
  r.add(
    "POST",
    "/quote-requests",
    "public",
    z.strictObject({ ...enquiryFields, message: z.string().trim().min(10).max(10000) }),
    (c, input) => acceptEnquiry(c, input, "quote"),
  );
  r.add(
    "POST",
    "/staff/quotes",
    "staff",
    z.strictObject({ clientId: uuid, projectId: uuid.optional() }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(a, async (tx) => {
        if (!(await tx.query("SELECT studio.staff_in_org($1) AS allowed", [d.clientId])).rows[0].allowed) throw missing();
        if (d.projectId) {
          const p = await project(tx, a, d.projectId);
          ensure(
            p.client_id === d.clientId,
            422,
            "WRONG_CUSTOMER",
            "Project customer mismatch",
          );
        }
        return (
          await tx.query(
            "INSERT INTO studio.quotes(client_id,kind,project_id) VALUES($1,$2,$3) RETURNING *",
            [
              d.clientId,
              d.projectId ? "change" : "initial",
              d.projectId ?? null,
            ],
          )
        ).rows[0];
      });
    },
  );
  r.add(
    "POST",
    "/staff/quotes/:id/revisions",
    "staff",
    z.strictObject({
      scope: scopeSchema,
      currency: z.string().regex(/^[A-Z]{3}$/),
      amountMinor: money,
      taxMinor: money,
      depositMinor: money.optional(),
      expiresAt: z.iso.datetime(),
      terms: z.strictObject({
        usageRights: z.string().trim().min(1).max(4000),
        deadline: z.iso.datetime().optional(),
      }).optional(),
    }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "manager"]);
      minorAmount(d.amountMinor);
      minorAmount(d.taxMinor);
      ensure(
        new Date(d.expiresAt) > new Date(),
        422,
        "INVALID_EXPIRY",
        "Quote expiry must be in the future",
      );
      return c.db.tx(a, async (tx) => {
        const q = (
          await tx.query("SELECT * FROM studio.quotes WHERE id=$1 FOR UPDATE", [
            c.params.id,
          ])
        ).rows[0];
        ensure(
          q && q.status !== "accepted" && q.status !== "cancelled",
          409,
          "QUOTE_CLOSED",
          "Quote is unavailable",
        );
        const terms = {
          usageRights: d.terms?.usageRights ?? null,
          deadline: d.terms?.deadline ?? null,
          turnaroundDays: d.scope.turnaroundDays,
          includedRevisions: d.scope.includedRevisions,
          paymentBeforeStart: true,
          paymentBeforeDelivery: true,
          depositMinor: d.depositMinor ?? null,
        };
        if (d.depositMinor !== undefined) {
          const deposit = minorAmount(d.depositMinor);
          const total = minorAmount(d.amountMinor) + minorAmount(d.taxMinor);
          ensure(q.kind === "initial" && deposit > 0n && deposit < total, 422, "INVALID_DEPOSIT", "Deposit must be less than the initial order total");
        }
        const termsJson = JSON.stringify(terms);
        const v = (
          await tx.query(
            `INSERT INTO studio.quote_revisions(quote_id,number,scope,currency,amount_minor,tax_minor,expires_at,terms,terms_hash)
             SELECT $1,coalesce(max(number),0)+1,$2,$3,$4,$5,$6,$7,$8 FROM studio.quote_revisions WHERE quote_id=$1 RETURNING *`,
            [
              q.id,
              JSON.stringify(d.scope),
              d.currency,
              d.amountMinor,
              d.taxMinor,
              d.expiresAt,
              termsJson,
              sha256(termsJson),
            ],
          )
        ).rows[0];
        await tx.query(
          `UPDATE studio.quotes SET current_revision_id=$2,status='draft' WHERE id=$1`,
          [q.id, v.id],
        );
        return v;
      });
    },
  );
  r.add(
    "POST",
    "/staff/quote-revisions/:id/send",
    "staff",
    empty,
    async (c) => {
      const a = staff(c.actor, ["owner", "manager"]);
      return c.db.tx(a, async (tx) => {
        const v = (
          await tx.query(
            `SELECT v.*,q.client_id FROM studio.quote_revisions v JOIN studio.quotes q ON q.id=v.quote_id WHERE v.id=$1 AND q.current_revision_id=v.id AND q.status IN ('draft','sent') FOR UPDATE OF q,v`,
            [c.params.id],
          )
        ).rows[0];
        ensure(
          v && new Date(v.expires_at) > new Date(),
          409,
          "QUOTE_UNAVAILABLE",
          "Quote is unavailable",
        );
        await tx.query(
          "UPDATE studio.quote_revisions SET sent_at=coalesce(sent_at,now()) WHERE id=$1",
          [v.id],
        );
        await tx.query(`UPDATE studio.quotes SET status='sent' WHERE id=$1`, [
          v.quote_id,
        ]);
        await audit(tx, a.id, "quote.sent", v.id);
        return { sent: true };
      });
    },
  );
  r.add("GET", "/quotes/:id", "user", empty, async (c) => {
    const a = user(c.actor);
    return c.db.tx(a, async (tx) => {
      const q = (
        await tx.query(
          `SELECT q.id,q.kind,q.project_id,q.status,v.id AS revision_id,v.scope,v.currency,v.amount_minor,v.tax_minor,v.expires_at,v.terms,v.terms_hash FROM studio.quotes q JOIN studio.quote_revisions v ON q.current_revision_id=v.id WHERE q.id=$1 AND (q.status IN('sent','accepted') OR studio.is_manager())`,
          [c.params.id],
        )
      ).rows[0];
      if (!q) throw missing();
      return q;
    });
  });
  r.add(
    "POST",
    "/quotes/:id/accept",
    "user",
    z.strictObject({ revisionId: uuid, termsHash: z.string().regex(/^[a-f0-9]{64}$/).optional() }),
    async (c, d) => {
      const a = user(c.actor);
      ensure(!a.projectId,403,'FORBIDDEN','Tracking access cannot accept quotes');
      return c.db.tx(a, async (tx) => {
        const access=(await tx.query('SELECT client_id FROM studio.quotes WHERE id=$1',[c.params.id])).rows[0];
        if(!access) throw missing();
        await buyerClient(tx,a,access.client_id);
        return once(
          tx,
          c.config.secret,
          a.id,
          "quote-accept:" + c.params.id,
          c.key,
          d,
          async () => {
            const q = (
              await tx.query(
                `SELECT q.*,v.scope,v.currency,v.amount_minor,v.tax_minor,v.expires_at,v.sent_at,v.terms,v.terms_hash FROM studio.quotes q JOIN studio.quote_revisions v ON v.id=q.current_revision_id WHERE q.id=$1 FOR UPDATE OF q,v`,
                [c.params.id],
              )
            ).rows[0];
            ensure(
              q &&
                q.status === "sent" &&
                q.current_revision_id === d.revisionId &&
                q.sent_at &&
                new Date(q.expires_at) > new Date(),
              409,
              "QUOTE_UNAVAILABLE",
              "This quote has expired or changed",
            );
            await buyerClient(tx, a, q.client_id);
            ensure(!d.termsHash || d.termsHash === q.terms_hash, 409, "QUOTE_TERMS_CHANGED", "Refresh the quote before accepting its terms");
            if (q.project_id)
              await project(tx, a, q.project_id, "approve", true);
            const total =
              minorAmount(q.amount_minor) + minorAmount(q.tax_minor);
            minorAmount(total.toString());
            const result = await materialize(tx, c, a, {
              clientId: q.client_id,
              quoteId: d.revisionId,
              currency: q.currency,
              subtotal: q.amount_minor,
              tax: q.tax_minor,
              total: total.toString(),
              scope: q.scope,
              title: "Custom creative project",
              quantity: 1,
              changeProject: q.project_id ?? undefined,
              depositMinor: q.terms?.depositMinor ?? undefined,
              quoteAcceptance: { terms: q.terms, termsHash: q.terms_hash, keyDigest: digest(c.config.secret, c.key!) },
            });
            await tx.query(
              `UPDATE studio.quotes SET status='accepted' WHERE id=$1`,
              [q.id],
            );
            return result;
          },
        );
      });
    },
  );
}
