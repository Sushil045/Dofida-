# F14 Invoices, currency, and accounting records

Local status on 2026-11-21. F14-01 and F14-02 verified. F14-03 remains open.

Migration 020 adds immutable payment obligation stages. Initial quotes can explicitly include a deposit in minor units, pinned in the accepted terms. Orders without a deposit retain their full-payment obligation. Staged orders use a deposit and a final balance that sum exactly to the tax-inclusive order total. Verified deposit funding can satisfy the production funding check. Staged delivery checks require both obligations to be satisfied by current net captures and exclude captures with pending refunds. Final payment initiation waits for the F16 delivery preparation gate.

Disposable PostgreSQL integration and review suites passed 38/38 with a synthetic 12,000 minor-unit quote split into 4,001 and 7,999. The test verified replay without extra obligations, deposit-only production funding, and the transition to fully paid after the synthetic final capture. The final initiation guard was typechecked. Hosted providers and the hosted database were outside the test environment.

Migration 031 records reconciled per-capture settlements separately from the captured currency and amount. Finance staff with organization membership and recent MFA-backed sign-in can record or retrieve the merchant statement facts under `/staff/payments/:id/settlement`. Supply the FX ratio in INR paise per capture minor unit. The API rounds half up using integer arithmetic, and PostgreSQL independently enforces conversion and net totals. Gross, fees, fee taxes and net INR are stored as distinct values. An identical submission returns the existing record. A different submission conflicts and needs separate reconciliation. One row represents one complete settlement for a capture.

The local regression covered foreign-currency rounding, inconsistent gross and net totals, concurrent duplicates, revoked staff access and separate capture facts. Provider settlement imports, corrections and split payouts still need their own reconciliation workflow. Shared refund and dispute reversal accounting (F14-03) and approved fiscal numbering, tax and export policy remain open.
