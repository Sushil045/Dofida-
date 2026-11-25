import { useRef, useState, type FormEvent } from "react";
import type { ReviewRequest } from "./LiveReviews";

type Checkout = (options: { mode: "sandbox" }) => {
  checkout(options: { paymentSessionId: string; redirectTarget: "_modal" }): Promise<unknown>;
};

let sdk: Promise<Checkout> | undefined;

function loadCheckout() {
  const page = window as Window & { Cashfree?: Checkout };
  if (page.Cashfree) return Promise.resolve(page.Cashfree);
  sdk ??= new Promise<Checkout>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
    const fail = () => {
      sdk = undefined;
      script.remove();
      reject(new Error("Checkout could not load. Please try again."));
    };
    script.onload = () => page.Cashfree ? resolve(page.Cashfree) : fail();
    script.onerror = fail;
    document.head.append(script);
  });
  return sdk;
}

export function FinalPayment({ balance, amount, request, refresh }: {
  balance: { orderId: string; obligationId: string };
  amount: string;
  request: ReviewRequest;
  refresh: () => void;
}) {
  const attempt = useRef<{ phone: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const phone = String(new FormData(event.currentTarget).get("phone") ?? "").trim();
    const current = attempt.current?.phone === phone ? attempt.current : { phone, key: crypto.randomUUID() };
    attempt.current = current;
    setBusy(true);
    setError("");
    try {
      const cashfree = await loadCheckout();
      const result = await request<{ status: string; checkout_session?: string }>(
        "/api/business/orders/" + balance.orderId + "/payment-attempts",
        { provider: "cashfree", customerPhone: phone, expectedObligationId: balance.obligationId }, "POST", current.key,
      );
      if (result.status !== "active" || !result.checkout_session) {
        throw new Error("Checkout is still being prepared. Check payment status before trying again.");
      }
      await cashfree({ mode: "sandbox" }).checkout({ paymentSessionId: result.checkout_session, redirectTarget: "_modal" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Checkout could not open.");
    } finally {
      refresh();
      setBusy(false);
    }
  }

  return <form onSubmit={pay}>
    <p>Cashfree sandbox checkout</p>
    <label className="catalog-field">Indian mobile number
      <input name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" maxLength={10} required />
    </label>
    <button className="button primary" disabled={busy}>{busy ? "Opening checkout…" : "Pay " + amount}</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}
