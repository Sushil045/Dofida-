import { z } from "zod";
import type { Tx } from "../platform/database.js";
import { ensure } from "../platform/errors.js";
import { audit } from "../platform/outbox.js";

const eventStatuses = new Map([
  ["payment.dispute.created", "open"],
  ["payment.dispute.under_review", "under_review"],
  ["payment.dispute.action_required", "open"],
  ["payment.dispute.won", "won"],
  ["payment.dispute.lost", "lost"],
  ["payment.dispute.closed", "closed"],
]);

const entitySchema = z.object({
  entity: z.literal("dispute"),
  id: z.string().regex(/^disp_[a-zA-Z0-9_-]{1,95}$/),
  payment_id: z.string().regex(/^pay_[a-zA-Z0-9_-]{1,96}$/),
  currency: z.string().regex(/^[A-Z]{3}$/),
  amount: z.number().int().positive(),
  status: z.string(),
});

export function razorpayDisputeEvent(event: unknown, timestamp: unknown, data: unknown) {
  if (typeof event !== "string") return;
  const status = eventStatuses.get(event);
  if (!status) return;
  const parsed = entitySchema.safeParse(data);
  const eventTime = z.number().int().positive().safeParse(timestamp);
  ensure(parsed.success && eventTime.success && parsed.data.status === status,
    400,"INVALID_DISPUTE_EVENT","Invalid Razorpay dispute event");
  return { ...parsed.data, eventTime: eventTime.data };
}

export async function lockRazorpayPayment(tx: Tx, paymentId: string) {
  await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('razorpay-capture:' || $1, 0))",[paymentId]);
}

export async function applyRazorpayDispute(tx: Tx, event: NonNullable<ReturnType<typeof razorpayDisputeEvent>>) {
  await lockRazorpayPayment(tx,event.payment_id);
  const { rowCount } = await tx.query(
    `INSERT INTO studio.razorpay_disputes AS previous
       (provider_dispute_id,provider_payment_id,currency,amount_minor,status,event_time)
     VALUES($1,$2,$3,$4,$5,$6)
     ON CONFLICT(provider_dispute_id) DO UPDATE
       SET amount_minor=EXCLUDED.amount_minor,status=EXCLUDED.status,event_time=EXCLUDED.event_time
     WHERE previous.provider_payment_id=EXCLUDED.provider_payment_id AND previous.currency=EXCLUDED.currency
       AND (previous.event_time<EXCLUDED.event_time OR
         (previous.event_time=EXCLUDED.event_time AND previous.status='won' AND EXCLUDED.status<>'won'))`,
    [event.id,event.payment_id,event.currency,event.amount,event.status,event.eventTime],
  );
  if (!rowCount) {
    const { rows: [previous] } = await tx.query(
      "SELECT provider_payment_id,currency FROM studio.razorpay_disputes WHERE provider_dispute_id=$1",[event.id],
    );
    ensure(previous?.provider_payment_id === event.payment_id && previous.currency === event.currency,
      400,"DISPUTE_PAYMENT_MISMATCH","Dispute does not match the recorded payment");
    return {duplicate:true};
  }

  // A dispute can refer to an existing refund. Hold funding without creating a second refund debit.
  const { rows: [capture] } = await tx.query(
    `UPDATE studio.payment_captures c SET dispute_hold=EXISTS (
       SELECT 1 FROM studio.razorpay_disputes d WHERE d.provider_payment_id=c.provider_payment_id
         AND (d.status<>'won' OR d.currency<>c.currency OR d.amount_minor>c.amount_minor))
     WHERE c.provider='razorpay' AND c.provider_payment_id=$1 RETURNING id,dispute_hold,currency,amount_minor`,
    [event.payment_id],
  );
  if (!capture) return {reconciliationRequired:true};

  await audit(tx,undefined,"payment.dispute_recorded",capture.id,{disputeId:event.id,status:event.status});
  const reconciliationRequired = ["lost","closed"].includes(event.status) ||
    capture.currency !== event.currency || BigInt(capture.amount_minor) < BigInt(event.amount);
  return {disputeHeld:capture.dispute_hold, reconciliationRequired};
}
