import { z } from "zod";
import { createHmac } from "node:crypto";
import type { Registry, Context } from "../platform/http.js";
import type { Tx, Database, Actor } from "../platform/database.js";
import { user, staff, recent } from "../platform/access.js";
import { ensure, missing } from "../platform/errors.js";
import { safeEqual, sha256 } from "../platform/crypto.js";
import { once } from "../platform/idempotency.js";
import { minorAmount } from "../platform/config.js";
import { audit, enqueue } from "../platform/outbox.js";
import { PaymentGateway } from "../../../../packages/integrations/payments.js";
import { empty, money } from "./catalog.js";
import { cashfreePaymentEvent } from "../../../../packages/integrations/cashfree-webhook.js";
import { createCashfreeSandboxOrder, readCashfreeSandboxCaptures } from "../../../../packages/integrations/cashfree.js";

export async function applyCapture(
  tx: Tx,
  payment: {
    id: string;
    order_id: string;
    amount: number;
    currency: string;
    status: string;
  },
  provider: "razorpay" | "cashfree" = "razorpay",
) {
  const attempt = (
    await tx.query(
      `SELECT a.*,o.amount_minor,o.captured_minor,o.id AS target_obligation,ord.currency,ord.status AS order_status FROM studio.payment_attempts a JOIN studio.payment_obligations o ON a.obligation_id=o.id JOIN studio.orders ord ON ord.id=o.order_id WHERE a.provider_order_id=$1 AND a.provider=$2 FOR UPDATE OF a,o`,
      [payment.order_id, provider],
    )
  ).rows[0];
  if (!attempt) return { reconciliationRequired: true };
  const capture = (
    await tx.query(
      `INSERT INTO studio.payment_captures(attempt_id,provider,provider_payment_id,currency,amount_minor) VALUES($1,$2,$3,$4,$5) ON CONFLICT(provider,provider_payment_id) DO NOTHING RETURNING id`,
      [attempt.id, provider, payment.id, payment.currency, String(payment.amount)],
    )
  ).rows[0];
  if (!capture) return { duplicate: true };
  const remaining =
    BigInt(attempt.amount_minor) - BigInt(attempt.captured_minor);
  if (
    payment.currency !== attempt.currency ||
    BigInt(payment.amount) !== BigInt(attempt.amount_minor) ||
    remaining <= 0n ||
    attempt.order_status === "cancelled"
  ) {
    await audit(tx, undefined, "payment.excess_or_mismatch", capture.id, {
      attemptId: attempt.id,
    });
    return { reconciliationRequired: true };
  }
  await tx.query(
    "INSERT INTO studio.capture_allocations(capture_id,obligation_id,amount_minor) VALUES($1,$2,$3)",
    [capture.id, attempt.target_obligation, remaining.toString()],
  );
  await tx.query(
    "UPDATE studio.payment_captures SET allocated_minor=$2 WHERE id=$1",
    [capture.id, remaining.toString()],
  );
  await tx.query(
    `UPDATE studio.payment_obligations SET captured_minor=amount_minor,status='satisfied' WHERE id=$1`,
    [attempt.target_obligation],
  );
  await tx.query(
    `UPDATE studio.payment_attempts SET status='captured' WHERE id=$1`,
    [attempt.id],
  );
  await audit(tx, undefined, "payment.captured", capture.id, {
    attemptId: attempt.id,
  });
  if (attempt.delivery_preparation_id) {
    const { rows: [result] } = await tx.query<{ id: string | null }>(
      "SELECT studio.release_captured_preparation($1) AS id", [attempt.id],
    );
    if (result?.id) {
      await audit(tx, undefined, "delivery.released_after_payment", result.id);
      return { captured: true, releaseId: result.id };
    }
    await audit(tx, undefined, "delivery.payment_requires_review", attempt.id);
    return { captured: true, reconciliationRequired: true };
  }
  return { captured: true };
}
export async function applyRefund(tx: Tx, remote:any, expectedId?:string) {
  ensure(remote && typeof remote.id==='string' && /^[a-zA-Z0-9_-]{1,100}$/.test(remote.id),400,'INVALID_REFUND_EVENT','Invalid provider refund');
  const row = (
    await tx.query(`SELECT r.*,c.provider_payment_id,c.currency FROM studio.refunds r JOIN studio.payment_captures c ON c.id=r.capture_id WHERE c.provider='razorpay' AND (${expectedId?'r.id=$1':"r.provider_ref=$1 OR (r.id::text=$2 AND r.status='unknown')"}) FOR UPDATE OF r,c`,expectedId?[expectedId]:[remote.id,typeof remote.receipt==='string'?remote.receipt:''])
  ).rows[0];
  if(!row)return {reconciliationRequired:true};
  ensure(remote.payment_id===row.provider_payment_id && remote.currency===row.currency && Number.isSafeInteger(remote.amount) && String(remote.amount)===row.amount_minor && (!remote.receipt||remote.receipt===row.id) && (!row.provider_ref||row.provider_ref===remote.id) && ['processed','pending','failed'].includes(remote.status),400,'REFUND_RESPONSE_MISMATCH','Provider refund does not match this operation');
  if(row.status==='succeeded')return {duplicate:true};
  await tx.query('UPDATE studio.refunds SET provider_ref=$2 WHERE id=$1',[row.id,remote.id]);
  if(remote.status!=='processed'){
    await tx.query("UPDATE studio.refunds SET status=$2 WHERE id=$1",[row.id,remote.status==='failed'?'failed':'unknown']);
    return {pending:remote.status==='pending'};
  }
  const id=row.id;
  await tx.query(
    "UPDATE studio.payment_captures SET refunded_minor=refunded_minor+$2 WHERE id=$1",
    [row.capture_id, row.amount_minor],
  );
  await tx.query(`UPDATE studio.refunds SET status='succeeded' WHERE id=$1`, [
    id,
  ]);
  await tx.query(
    `UPDATE studio.payment_obligations SET status='refunded' WHERE id IN(SELECT obligation_id FROM studio.capture_allocations WHERE capture_id=$1)`,
    [row.capture_id],
  );
  await audit(tx, undefined, "refund.completed", id);
}
export function billingRoutes(r: Registry) {
  const gateway = new PaymentGateway(r.config);
  async function checkFinalAttempt(tx: Tx, attemptId: string) {
    const recovery = r.config.deliveryRecovery;
    const { rows: [attempt] } = await tx.query<{
      status: string; delivery_preparation_id: string; current_preparation: string | null;
    }>(
      `SELECT a.status,a.delivery_preparation_id,
         CASE WHEN a.status IN ('pending','active','unknown')
         THEN studio.final_checkout_preparation(a.obligation_id,$2,$3,$4) END AS current_preparation
       FROM studio.payment_attempts a WHERE a.id=$1`,
      [attemptId,recovery?.bucket ?? null,recovery?.region ?? null,recovery?.endpoint ?? null],
    );
    if (!attempt) throw missing();
    if (["pending","active","unknown"].includes(attempt.status)) {
      ensure(attempt.delivery_preparation_id === attempt.current_preparation,
        409,"FINAL_PAYMENT_NOT_READY","The prepared delivery is no longer ready for final payment");
    }
  }
  r.add("POST", "/orders/:id/payment-attempts", "user", z.strictObject({
    provider: z.enum(["cashfree", "razorpay"]).optional(),
    customerPhone: z.string().regex(/^[6-9]\d{9}$/).optional(),
    expectedObligationId: z.uuid().optional(),
  }), async (c, input) => {
    const a = user(c.actor);
    const cashfree = c.config.cashfree;
    const provider = input.provider ?? (cashfree.sandboxClientId ? "cashfree" : "razorpay");
    ensure(
      !a.projectId,
      403,
      "FORBIDDEN",
      "Tracking access cannot initiate payments",
    );
    ensure(
      provider === "cashfree"
        ? cashfree.sandboxClientId && cashfree.sandboxSecret && cashfree.webhookSecret
        : c.config.razorpay.key && c.config.razorpay.secret,
      503,
      "PAYMENTS_NOT_CONFIGURED",
      "Payments are not configured",
    );
    const attempt = await c.db.tx(a, async (tx) => {
      const order = (
        await tx.query("SELECT * FROM studio.orders WHERE id=$1", [c.params.id])
      ).rows[0];
      if (!order) throw missing();
      if (provider === "cashfree") {
        ensure(order.currency === "INR" && input.customerPhone, 422, "CASHFREE_CHECKOUT_DETAILS",
          "Cashfree sandbox checkout requires an INR order and an Indian mobile number");
      }
      const membership = await tx.query("SELECT studio.org_role($1) AS role", [order.client_id]);
      ensure(["buyer","billing"].includes(membership.rows[0]?.role),403,"FORBIDDEN","Billing access is required");
      ensure(
        order.status !== "cancelled",
        409,
        "ORDER_CANCELLED",
        "Order is cancelled",
      );
      return once(
        tx,
        c.config.secret,
        a.id,
        "payment:" + order.id,
        c.key,
        input,
        async () => {
          const obligation = (
            await tx.query(
              `SELECT * FROM studio.payment_obligations WHERE order_id=$1 AND status<>'satisfied'
               ORDER BY CASE kind WHEN 'deposit' THEN 0 ELSE 1 END,id LIMIT 1 FOR UPDATE`,
              [order.id],
            )
          ).rows[0];
          ensure(
            obligation && obligation.status === "pending",
            409,
            "PAYMENT_NOT_DUE",
            "No payment is due",
          );
          ensure(!input.expectedObligationId || obligation.id === input.expectedObligationId,
            409, "PAYMENT_CHANGED", "Refresh the project before paying");
          const recovery = c.config.deliveryRecovery;
          const preparation = obligation.kind === "final" && recovery
            ? (await tx.query<{ id: string | null }>(
              "SELECT studio.final_checkout_preparation($1,$2,$3,$4) AS id",
              [obligation.id,recovery.bucket,recovery.region,recovery.endpoint ?? null],
            )).rows[0]?.id
            : null;
          ensure(
            obligation.kind !== "final" || preparation,
            409,
            "FINAL_PAYMENT_NOT_READY",
            "The studio must prepare the approved delivery before requesting the final balance",
          );
          const existing = (
            await tx.query(
              `SELECT id,provider,delivery_preparation_id FROM studio.payment_attempts WHERE obligation_id=$1 AND status IN('pending','active','unknown')`,
              [obligation.id],
            )
          ).rows[0];
          if (existing) {
            ensure(obligation.kind !== "final" || existing.delivery_preparation_id === preparation,
              409,"PAYMENT_RECONCILIATION_REQUIRED","Resolve the existing final payment attempt before changing the delivery");
            ensure(existing.provider === provider, 409, "PAYMENT_RECONCILIATION_REQUIRED",
              "Resolve the current payment attempt before changing provider");
            return existing;
          }
          if (provider === "cashfree") {
            const minor = minorAmount(obligation.amount_minor);
            ensure(minor >= 100n && minor <= 99_999_999_999_999n, 422, "PROVIDER_AMOUNT_LIMIT", "Amount is outside the supported checkout range");
          }
          return (
            await tx.query(
              `INSERT INTO studio.payment_attempts(obligation_id,provider,delivery_preparation_id) VALUES($1,$2,$3) RETURNING id,provider,delivery_preparation_id`,
              [obligation.id, provider, preparation ?? null],
            )
          ).rows[0];
        },
      );
    });
    ensure(attempt.provider === provider || (!attempt.provider && provider === "razorpay"), 409,
      "PAYMENT_RECONCILIATION_REQUIRED", "Resolve the current payment attempt before changing provider");
    if (attempt.delivery_preparation_id) await c.db.tx(a, tx => checkFinalAttempt(tx, attempt.id));
    const claimed = await c.db.tx(
      a,
      async (tx) =>
        (
          await tx.query(
            `UPDATE studio.payment_attempts SET status='unknown',provider_order_id=coalesce(provider_order_id,$2)
             WHERE id=$1 AND status='pending' RETURNING id`,
            [attempt.id, provider === "cashfree" ? "df_" + attempt.id : null],
          )
        ).rowCount,
    );
    if (claimed) {
      const expected = await c.db.tx(
        a,
        async (tx) =>
          (
            await tx.query(
              "SELECT o.amount_minor,ord.currency FROM studio.payment_attempts a JOIN studio.payment_obligations o ON a.obligation_id=o.id JOIN studio.orders ord ON ord.id=o.order_id WHERE a.id=$1",
              [attempt.id],
            )
          ).rows[0],
      );
      try {
        if (provider === "cashfree") {
          const remote = await createCashfreeSandboxOrder(cashfree, attempt.id, a.id, input.customerPhone!, expected.amount_minor);
          await c.db.tx(a, tx => tx.query(
            "UPDATE studio.payment_attempts SET checkout_session=$2,status='active' WHERE id=$1 AND status='unknown' AND provider_order_id=$3",
            [attempt.id, remote.checkoutSession, remote.orderId],
          ));
        } else {
        const remote = await gateway.createOrder(
          attempt.id,
          expected.amount_minor,
          expected.currency,
        );
        ensure(
          remote.id &&
            remote.receipt === attempt.id &&
            String(remote.amount) === expected.amount_minor &&
            remote.currency === expected.currency,
          503,
          "PAYMENT_RESPONSE_MISMATCH",
          "Provider response could not be verified",
        );
        await c.db.tx(a, async (tx) => {
          await tx.query(
            `UPDATE studio.payment_attempts SET provider_order_id=$2,status='active' WHERE id=$1 AND status='unknown'`,
            [attempt.id, remote.id],
          );
          await enqueue(
            tx,
            "payment.reconcile",
            "payment-reconcile:" + attempt.id,
            { attemptId: attempt.id },
          );
        });
        }
      } catch {
        if (provider === "razorpay") await c.db.tx(a, (tx) =>
          enqueue(tx, "payment.reconcile", "payment-reconcile:" + attempt.id, {
            attemptId: attempt.id,
          }),
        );
      }
    }
    return c.db.tx(a, async (tx) => {
      if (attempt.delivery_preparation_id) await checkFinalAttempt(tx, attempt.id);
      const row = (
        await tx.query(
          "SELECT id,status,provider,provider_order_id,CASE WHEN status='active' THEN checkout_session END AS checkout_session FROM studio.payment_attempts WHERE id=$1",
          [attempt.id],
        )
      ).rows[0];
      return { ...row, ...(provider === "razorpay" && { keyId: c.config.razorpay.key }) };
    });
  });
  r.add("GET", "/orders/:id/payments", "user", empty, async (c) => {
    const a = user(c.actor);
    return c.db.tx(a, async (tx) => {
      ensure(
        (
          await tx.query("SELECT id FROM studio.orders WHERE id=$1", [
            c.params.id,
          ])
        ).rowCount,
        404,
        "NOT_FOUND",
        "Order not found",
      );
      return (
        await tx.query(
          `SELECT a.id,a.status,a.provider_order_id,o.amount_minor,o.captured_minor FROM studio.payment_attempts a JOIN studio.payment_obligations o ON a.obligation_id=o.id WHERE o.order_id=$1 ORDER BY a.created_at DESC LIMIT 100`,
          [c.params.id],
        )
      ).rows;
    });
  });
  r.add(
    "POST",
    "/webhooks/payments/cashfree",
    "webhook",
    z.any(),
    async (c, raw) => {
      ensure(c.config.cashfree.webhookSecret, 503, "PAYMENTS_NOT_CONFIGURED", "Cashfree webhooks are not configured");
      const event = cashfreePaymentEvent(raw, c.req.headers["x-webhook-timestamp"],
        c.req.headers["x-webhook-signature"], c.config.cashfree.webhookSecret);
      return c.db.tx(undefined, async tx => {
        const { rows: [entry] } = await tx.query(
          `INSERT INTO studio.payment_events(provider,event_id,payload) VALUES('cashfree',$1,$2)
           ON CONFLICT(provider,event_id) DO NOTHING RETURNING id`,
          [sha256(JSON.stringify(event)), JSON.stringify(event)],
        );
        if (!entry) return { accepted: true, duplicate: true };
        const result = event.paid
          ? event.orderAmount === event.paymentAmount && event.paymentAmount > 0
            ? await applyCapture(tx, {
              id: event.paymentId, order_id: event.orderId, amount: event.paymentAmount,
              currency: event.currency, status: "captured",
            }, "cashfree")
            : { reconciliationRequired: true }
          : {};
        await tx.query("UPDATE studio.payment_events SET status=$2 WHERE id=$1",
          [entry.id, "reconciliationRequired" in result ? "reconciliation_required" : "complete"]);
        return { accepted: true, ...result };
      }, "billing");
    },
  );
  r.add(
    "POST",
    "/webhooks/payments/razorpay",
    "webhook",
    z.any(),
    async (c, d) => {
      ensure(
        c.config.razorpay.webhookSecret,
        503,
        "PAYMENTS_NOT_CONFIGURED",
        "Webhooks are not configured",
      );
      ensure(
        Buffer.isBuffer(d),
        400,
        "RAW_BODY_REQUIRED",
        "Expected JSON webhook bytes",
      );
      const signature = c.req.headers["x-razorpay-signature"],
        eventId = c.req.headers["x-razorpay-event-id"];
      ensure(
        typeof signature === "string" &&
          safeEqual(
            signature,
            createHmac("sha256", c.config.razorpay.webhookSecret)
              .update(d)
              .digest("hex"),
          ),
        401,
        "INVALID_SIGNATURE",
        "Webhook signature is invalid",
      );
      ensure(
        typeof eventId === "string" && eventId.length <= 200,
        400,
        "EVENT_ID_REQUIRED",
        "Provider event identifier is required",
      );
      let event: any;
      try {
        event = JSON.parse(d.toString("utf8"));
      } catch {
        ensure(false, 400, "INVALID_WEBHOOK", "Malformed webhook");
      }
      ensure(event && typeof event === "object" && !Array.isArray(event), 400, "INVALID_WEBHOOK", "Malformed webhook");
      if (c.config.razorpay.accountId) {
        ensure(event.account_id === c.config.razorpay.accountId, 403, "PAYMENT_ACCOUNT_MISMATCH", "Wrong payment account");
      }
      const entity = event.payload?.payment?.entity,
        refund = event.payload?.refund?.entity;
      const safe = entity
        ? {
            event: event.event,
            id: entity.id,
            order_id: entity.order_id,
            amount: entity.amount,
            currency: entity.currency,
            status: entity.status,
          }
        : refund
          ? { event: event.event, id: refund.id, status: refund.status }
          : { event: event.event };
      return c.db.tx(
        undefined,
        async (tx) => {
          const row = (
            await tx.query(
              `INSERT INTO studio.payment_events(provider,event_id,payload) VALUES('razorpay',$1,$2) ON CONFLICT(provider,event_id) DO NOTHING RETURNING id`,
              [eventId, JSON.stringify(safe)],
            )
          ).rows[0];
          if (!row) return { accepted: true, duplicate: true };
          let result: unknown = { accepted: true };
          if (event.event === "payment.captured") {
            ensure(
              entity &&
                typeof entity.id === "string" &&
                typeof entity.order_id === "string" &&
                Number.isSafeInteger(entity.amount) &&
                entity.amount > 0 &&
                /^[A-Z]{3}$/.test(entity.currency) &&
                entity.status === "captured",
              400,
              "INVALID_WEBHOOK",
              "Invalid captured payment",
            );
            result = await applyCapture(tx, entity);
          } else if (['refund.processed','refund.failed'].includes(event.event) && refund?.id) {
            ensure(refund.status===(event.event==='refund.processed'?'processed':'failed'),400,'INVALID_REFUND_EVENT','Refund event status is inconsistent');
            result=await applyRefund(tx,refund);
          }
          await tx.query(
            `UPDATE studio.payment_events SET status='complete' WHERE id=$1`,
            [row.id],
          );
          return { accepted: true, ...(result as object) };
        },
        "billing",
      );
    },
  );
  r.add(
    "POST",
    "/staff/payments/:id/refunds",
    "staff",
    z.strictObject({ amountMinor: money, reason: z.string().min(1).max(1000) }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "finance"]);
      recent(a);
      ensure(
        c.config.razorpay.key && c.config.razorpay.secret,
        503,
        "PAYMENTS_NOT_CONFIGURED",
        "Payments are not configured",
      );
      const amount = minorAmount(d.amountMinor);
      ensure(amount > 0n, 422, "INVALID_REFUND", "Refund must be positive");
      const refund = await c.db.tx(a, async (tx) => {
        const capture = (
          await tx.query(
            "SELECT * FROM studio.payment_captures WHERE id=$1 FOR UPDATE",
            [c.params.id],
          )
        ).rows[0];
        if (!capture) throw missing();
        ensure(capture.provider === "razorpay", 409, "REFUND_PROVIDER_UNAVAILABLE", "Refund reconciliation is unavailable for this payment provider");
        return once(
          tx,
          c.config.secret,
          a.id,
          "refund:" + capture.id,
          c.key,
          d,
          async () => {
            const reserved = (
              await tx.query(
                `SELECT coalesce(sum(amount_minor),0)::text AS amount FROM studio.refunds WHERE capture_id=$1 AND status IN('pending','unknown','succeeded')`,
                [capture.id],
              )
            ).rows[0].amount;
            ensure(
              amount + BigInt(reserved) <= BigInt(capture.amount_minor),
              409,
              "REFUND_LIMIT",
              "Refund exceeds the remaining captured amount",
            );
            const row = (
              await tx.query(
                "INSERT INTO studio.refunds(capture_id,amount_minor) VALUES($1,$2) RETURNING id",
                [capture.id, d.amountMinor],
              )
            ).rows[0];
            await audit(tx, a.id, "refund.requested", row.id, {
              reason: d.reason,
            });
            return row;
          },
        );
      });
      const claimed = await c.db.tx(
        a,
        async (tx) =>
          (
            await tx.query(
              `UPDATE studio.refunds SET status='unknown' WHERE id=$1 AND status='pending' RETURNING id`,
              [refund.id],
            )
          ).rowCount,
      );
      if (claimed) {
        const capture = await c.db.tx(
          a,
          async (tx) =>
            (
              await tx.query(
                "SELECT c.provider_payment_id,r.amount_minor FROM studio.refunds r JOIN studio.payment_captures c ON r.capture_id=c.id WHERE r.id=$1",
                [refund.id],
              )
            ).rows[0],
        );
        try {
          const remote = await gateway.refund(
            capture.provider_payment_id,
            capture.amount_minor,
            refund.id,
          );
          await c.db.tx(a, async (tx) => {
            await applyRefund(tx,remote,refund.id);
          });
        } catch {
          /* An ambiguous external refund remains reserved for reconciliation, never retried blindly. */
        }
      }
      return c.db.tx(
        a,
        async (tx) =>
          (
            await tx.query(
              "SELECT id,status,amount_minor,provider_ref FROM studio.refunds WHERE id=$1",
              [refund.id],
            )
          ).rows[0],
      );
    },
  );
  r.add(
    "POST",
    "/staff/payment-attempts/:id/reconcile",
    "staff",
    z.strictObject({ providerOrderId: z.string().max(100).optional() }),
    async (c, d) => {
      const a = staff(c.actor, ["owner", "finance"]);
      recent(a);
      return reconcilePayment(c.db, gateway, c.params.id!, d.providerOrderId, a, c.config.cashfree);
    },
  );
}

export async function reconcilePayment(
  db: Database,
  gateway: PaymentGateway,
  id: string,
  provided?: string,
  actor?: Actor,
  cashfree?: Context["config"]["cashfree"],
) {
  const attempt = await db.tx(
    actor,
    async (tx) =>
      (
        await tx.query(
          "SELECT a.*,o.amount_minor,ord.currency FROM studio.payment_attempts a JOIN studio.payment_obligations o ON o.id=a.obligation_id JOIN studio.orders ord ON ord.id=o.order_id WHERE a.id=$1",
          [id],
        )
      ).rows[0],
    actor ? "" : "billing",
  );
  if (!attempt) throw missing();
  if (attempt.provider === "cashfree") {
    if (!cashfree || attempt.currency !== "INR" || !attempt.provider_order_id) return { requiresManualReconciliation: true };
    const payments = await readCashfreeSandboxCaptures(cashfree, attempt.provider_order_id, attempt.amount_minor);
    if (!payments.length) return { requiresManualReconciliation: true };
    const results = await db.tx(actor, async tx => {
      const entries = [];
      for (const payment of payments) entries.push(await applyCapture(tx, {
        id: payment.cf_payment_id, order_id: payment.order_id, currency: "INR",
        amount: Number(attempt.amount_minor), status: "captured",
      }, "cashfree"));
      return entries;
    }, actor ? "" : "billing");
    return { reconciled: results.some(result => result.captured || result.duplicate),
      requiresManualReconciliation: results.some(result => result.reconciliationRequired) };
  }
  if (attempt.provider !== "razorpay") return { requiresManualReconciliation: true };
  const reference = attempt.provider_order_id ?? provided;
  if (!reference) return { requiresManualReconciliation: true };
  const remote = await gateway.order(reference);
  ensure(
    remote.receipt === attempt.id &&
      String(remote.amount) === attempt.amount_minor &&
      remote.currency === attempt.currency,
    409,
    "PROVIDER_REFERENCE_MISMATCH",
    "Provider order does not match this attempt",
  );
  const payments = await gateway.orderPayments(reference);
  await db.tx(
    actor,
    async (tx) => {
      const updated = await tx.query(
        "UPDATE studio.payment_attempts SET provider_order_id=coalesce(provider_order_id,$2) WHERE id=$1",
        [id, reference],
      );
      if (!updated.rowCount) throw missing();
      for (const item of payments.items ?? [])
        if (item.status === "captured") await applyCapture(tx, item);
    },
    actor ? "" : "billing",
  );
  return { reconciled: true };
}
