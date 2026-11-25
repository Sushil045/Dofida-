import type { RuntimeConfig } from "../../apps/api/src/platform/config.js";
import { AppError, ensure } from "../../apps/api/src/platform/errors.js";

export class PaymentGateway {
  constructor(private config: RuntimeConfig) {}
  async call(path: string, method = "GET", data?: unknown) {
    const { key, secret } = this.config.razorpay;
    ensure(
      key && secret,
      503,
      "PAYMENTS_NOT_CONFIGURED",
      "Payments are not configured",
    );
    const response = await fetch("https://api.razorpay.com/v1" + path, {
      method,
      headers: {
        Authorization:
          "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
        "Content-Type": "application/json",
      },
      ...(data ? { body: JSON.stringify(data) } : {}),
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!response.ok)
      throw new AppError(
        response.status >= 500 ? 503 : 422,
        response.status >= 500
          ? "PAYMENT_PROVIDER_UNAVAILABLE"
          : "PAYMENT_PROVIDER_REJECTED",
        "The payment provider could not complete this request",
      );
    return (await response.json()) as any;
  }
  createOrder(attemptId: string, amount: string, currency: string) {
    const minor = Number(amount);
    ensure(
      Number.isSafeInteger(minor) && minor > 0,
      422,
      "PROVIDER_AMOUNT_LIMIT",
      "Amount is outside the supported payment range",
    );
    return this.call("/orders", "POST", {
      amount: minor,
      currency,
      receipt: attemptId,
    });
  }
  order(id: string) {
    ensure(
      /^[a-zA-Z0-9_-]{1,100}$/.test(id),
      400,
      "INVALID_REFERENCE",
      "Invalid provider reference",
    );
    return this.call("/orders/" + id);
  }
  orderPayments(id: string) {
    ensure(
      /^[a-zA-Z0-9_-]{1,100}$/.test(id),
      400,
      "INVALID_REFERENCE",
      "Invalid provider reference",
    );
    return this.call("/orders/" + id + "/payments");
  }
  refund(paymentId: string, amount: string, receipt: string) {
    ensure(
      /^[a-zA-Z0-9_-]{1,100}$/.test(paymentId),
      400,
      "INVALID_REFERENCE",
      "Invalid payment reference",
    );
    const minor = Number(amount);
    ensure(
      Number.isSafeInteger(minor) && minor > 0,
      422,
      "PROVIDER_AMOUNT_LIMIT",
      "Amount is outside the supported range",
    );
    return this.call("/payments/" + paymentId + "/refund", "POST", {
      amount: minor,
      receipt,
    });
  }
}
