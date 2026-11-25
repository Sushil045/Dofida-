# F15 Payment providers

Local status on 2026-11-21. F15-01 and F15-02 verified for the implemented Cashfree sandbox and existing Razorpay backend paths. F15-03 remains open.

- Cashfree sandbox checkout derives the order amount from the stored INR obligation. Local configuration requires separate sandbox credentials and a merchant webhook secret. Cashfree creates no live orders through this implementation.
- A signed Cashfree success event uses exact INR paise and provider-specific order matching. Unmatched or inconsistent events require reconciliation. Authorization and checkout creation do not settle obligations. Failure events never reverse captured success. Razorpay supports an explicit signed account ID check when configured, and Razorpay refund and reconciliation routes are scoped to Razorpay.
- Cashfree timeouts retain the attempt, prevent another gateway from opening a charge, and can be reconciled by authorized staff using the same merchant credentials and a verified captured payment. No automatic fallback follows an absent or inconclusive response.

Migration 021 adds restricted checkout-session storage. Foundation, integration and review suites passed 45/45 using fresh disposable PostgreSQL and mocked Cashfree requests. Backend typecheck passed. The synthetic tests covered invalid signatures and amount/order mismatches, duplicates, late failure, timeout, blocked fallback and authenticated recovery.

Open: eligible international PayPal and its country policy, production Cashfree and merchant verification, automatic terminal no-charge resolution before fallback, daily settlement and disputes, F14 accounting dependencies and F16 final-payment activation. No hosted schema migration, browser checkout SDK activation or provider payment occurred.
