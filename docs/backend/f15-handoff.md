# F15 Payment providers

Local status on 2026-11-21. F15-01 and F15-02 verified for the implemented Cashfree sandbox and existing Razorpay backend paths. F15-03 remains open.

- Cashfree sandbox checkout derives the order amount from the stored INR obligation. Local configuration requires separate sandbox credentials and a merchant webhook secret. Cashfree creates no live orders through this implementation.
- A signed Cashfree success event uses exact INR paise and provider-specific order matching. Unmatched or inconsistent events require reconciliation. Authorization and checkout creation do not settle obligations. Failure events never reverse captured success. Razorpay supports an explicit signed account ID check when configured, and Razorpay refund and reconciliation routes are scoped to Razorpay.
- Cashfree timeouts retain the attempt, prevent another gateway from opening a charge, and can be reconciled by authorized staff using the same merchant credentials and a verified captured payment. No automatic fallback follows an absent or inconclusive response.

Migration 021 adds restricted checkout-session storage. Foundation, integration and review suites passed 45/45 using fresh disposable PostgreSQL and mocked Cashfree requests. Backend typecheck passed. The synthetic tests covered invalid signatures and amount/order mismatches, duplicates, late failure, timeout, blocked fallback and authenticated recovery.

2026-12-08: Staff reconciliation can close a Cashfree sandbox attempt when the matching remote order reports `EXPIRED` or `TERMINATED` and all listed payments are confirmed inactive and uncaptured. Inconclusive states, pending authorizations, and existing local captures keep fallback blocked. Regression coverage shows an inconclusive attempt cannot open a Razorpay order and verified terminal closure allows one. The combined build and 56/56 tests passed with simulated providers and disposable PostgreSQL. [Cashfree order states](https://www.cashfree.com/docs/api-reference/payments/latest/orders/get-order) · [Cashfree payment states](https://www.cashfree.com/docs/api-reference/payments/latest/payments/get-payments-for-an-order)

Open: eligible international PayPal and its verified country policy, production Cashfree and merchant verification, provider settlement reconciliation and hosted final-payment activation. No hosted schema migration, browser checkout SDK activation or provider payment occurred.
