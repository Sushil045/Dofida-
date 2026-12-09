import { z } from "zod";
import type { RuntimeConfig } from "../../apps/api/src/platform/config.js";
import { ensure } from "../../apps/api/src/platform/errors.js";

async function sandboxRequest(config: RuntimeConfig["cashfree"], path: string, init: RequestInit = {}) {
  ensure(config.sandboxClientId && config.sandboxSecret, 503, "PAYMENTS_NOT_CONFIGURED", "Cashfree sandbox is not configured");
  const headers = new Headers(init.headers);
  headers.set("x-api-version", "2026-01-01");
  headers.set("x-client-id", config.sandboxClientId);
  headers.set("x-client-secret", config.sandboxSecret);
  const response = await fetch("https://sandbox.cashfree.com/pg" + path, {
    ...init, headers, redirect: "error", signal: AbortSignal.timeout(10_000),
  });
  ensure(response.ok, 503, "PAYMENT_PROVIDER_UNAVAILABLE", "Cashfree checkout could not be verified");
  return response;
}

export async function createCashfreeSandboxOrder(
  config: RuntimeConfig["cashfree"], id: string, customerId: string, customerPhone: string, amountMinor: string,
) {
  const minor = Number(amountMinor);
  ensure(Number.isSafeInteger(minor) && minor >= 100 && minor <= 99_999_999_999_999, 422,
    "PROVIDER_AMOUNT_LIMIT", "Amount is outside the supported checkout range");
  const amount = Number((minor / 100).toFixed(2));
  const orderId = "df_" + id;
  const response = await sandboxRequest(config, "/orders", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-idempotency-key": id,
    },
    body: JSON.stringify({
      order_id: orderId, order_currency: "INR", order_amount: amount,
      customer_details: { customer_id: customerId, customer_phone: customerPhone },
    }),
  });
  const remote = z.object({
    order_id: z.literal(orderId), order_amount: z.literal(amount), order_currency: z.literal("INR"),
    order_status: z.literal("ACTIVE"), payment_session_id: z.string().regex(/^[A-Za-z0-9_-]{12,512}$/),
  }).safeParse(await response.json());
  ensure(remote.success, 503, "PAYMENT_RESPONSE_MISMATCH", "Cashfree order did not match the request");
  return { orderId, checkoutSession: remote.data.payment_session_id };
}

export async function inspectCashfreeSandboxOrder(config: RuntimeConfig["cashfree"], orderId: string, amountMinor: string) {
  ensure(/^df_[0-9a-f-]{36}$/.test(orderId), 400, "INVALID_REFERENCE", "Invalid Cashfree reference");
  const major = Number((Number(amountMinor) / 100).toFixed(2));
  const path = "/orders/" + orderId;
  const order = z.object({
    order_id: z.literal(orderId), order_amount: z.literal(major), order_currency: z.literal("INR"),
    order_status: z.string(),
  }).safeParse(await (await sandboxRequest(config, path)).json());
  ensure(order.success, 409, "PROVIDER_REFERENCE_MISMATCH", "Cashfree order does not match this attempt");
  const orderStatus = order.data.order_status;
  const terminal = orderStatus === "EXPIRED" || orderStatus === "TERMINATED";
  if (orderStatus !== "PAID" && !terminal) return { captures: [], closedWithoutCharge: false, orderStatus };
  const payments = z.array(z.object({
    cf_payment_id: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/), order_id: z.string(),
    payment_currency: z.string(), payment_amount: z.number(), payment_status: z.string(),
    is_captured: z.boolean().optional(), authorization: z.unknown().optional(),
  })).safeParse(await (await sandboxRequest(config, path + "/payments")).json());
  ensure(payments.success, 409, "PROVIDER_REFERENCE_MISMATCH", "Cashfree payments could not be verified");
  const belongsToOrder = (payment: (typeof payments.data)[number]) => payment.order_id === orderId &&
    payment.payment_currency === "INR" && payment.payment_amount === major;
  const captures = payments.data.filter(payment => belongsToOrder(payment) &&
    payment.payment_status === "SUCCESS" && payment.is_captured === true);
  const closedWithoutCharge = terminal && payments.data.every(payment => belongsToOrder(payment) &&
    payment.is_captured === false && payment.authorization == null &&
    ["FAILED","USER_DROPPED","VOID","CANCELLED","NOT_ATTEMPTED"].includes(payment.payment_status));
  return { captures, closedWithoutCharge, orderStatus };
}
