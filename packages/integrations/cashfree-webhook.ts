import { createHmac } from "node:crypto";
import { z } from "zod";
import { safeEqual } from "../../apps/api/src/platform/crypto.js";
import { ensure } from "../../apps/api/src/platform/errors.js";

const reference = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);
const amount = z.string().regex(/^\d{1,13}(?:\.\d{1,2})?$/);
const paymentEvent = z.object({
  type: z.enum(["PAYMENT_SUCCESS_WEBHOOK", "PAYMENT_FAILED_WEBHOOK", "PAYMENT_USER_DROPPED_WEBHOOK"]),
  data: z.object({
    order: z.object({ order_id: reference, order_amount: amount, order_currency: z.literal("INR") }),
    payment: z.object({
      cf_payment_id: reference, payment_amount: amount, payment_currency: z.literal("INR"),
      payment_status: z.enum(["SUCCESS", "FAILED", "USER_DROPPED"]),
    }),
  }),
});

function inPaise(value: string): number {
  const [whole, fraction = ""] = value.split(".");
  return Number(BigInt(whole!) * 100n + BigInt(fraction.padEnd(2, "0")));
}

export function cashfreePaymentEvent(raw: unknown, timestamp: unknown, signature: unknown, secret: string) {
  ensure(Buffer.isBuffer(raw), 400, "RAW_BODY_REQUIRED", "Expected JSON webhook bytes");
  ensure(typeof timestamp === "string" && /^\d{13}$/.test(timestamp) && typeof signature === "string" &&
    safeEqual(signature, createHmac("sha256", secret).update(timestamp).update(raw).digest("base64")),
    401, "INVALID_SIGNATURE", "Webhook signature is invalid");
  let parsed: unknown;
  try {
    // Keep the signed number tokens exact for provider IDs and INR amounts.
    parsed = (JSON.parse as (text: string, reviver: (key: string, value: unknown, context?: { source: string }) => unknown) => unknown)(
      raw.toString("utf8"), (key, value, context) =>
        typeof value === "number" && ["cf_payment_id", "order_amount", "payment_amount"].includes(key) ? context?.source : value,
    );
  } catch {
    ensure(false, 400, "INVALID_WEBHOOK", "Malformed webhook");
  }
  const event = paymentEvent.safeParse(parsed);
  ensure(event.success, 400, "INVALID_WEBHOOK", "Unsupported or invalid Cashfree payment event");
  const { type, data: { order, payment } } = event.data;
  const expectedStatus = type === "PAYMENT_SUCCESS_WEBHOOK" ? "SUCCESS" :
    type === "PAYMENT_FAILED_WEBHOOK" ? "FAILED" : "USER_DROPPED";
  ensure(payment.payment_status === expectedStatus, 400, "INVALID_WEBHOOK", "Payment status does not match the event");
  return {
    type, paymentId: payment.cf_payment_id, orderId: order.order_id,
    orderAmount: inPaise(order.order_amount), paymentAmount: inPaise(payment.payment_amount),
    currency: order.order_currency, paid: expectedStatus === "SUCCESS",
  };
}
