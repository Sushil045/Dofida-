# F13 Quotations, acceptance, and scope changes

Verified locally on 2026-11-21. Migration 019 adds quote terms and their hash, plus a database guard for purchased order items. Quote revisions expose the proposed terms before acceptance. The immutable order policy records the accepted terms and the keyed idempotency digest. Usage rights and a fixed deadline can be supplied when drafting a quote. Older quotes retain their original evidence, and existing clients can accept by exact revision ID. Clients that send a terms hash receive a conflict if it differs from the current revision.

- F13-01. Expired and superseded offers were rejected. Stale terms and conflicting retries returned explicit conflicts. Accepted offers stayed closed to new revisions, and sent terms could not be rewritten.
- F13-02. Two concurrent identical accepts produced one immutable order, one payment obligation and one project. The amount and tax matched the accepted offer.
- F13-03. A separately accepted scope change waited for verified payment, added deliverables and revision allowance once, and kept the original project, purchased scope and tracking grants intact.

Integration and review suites passed 37/37 on the final migration in disposable PostgreSQL. Backend TypeScript passed. Portal quote screens, hosted migration and live provider checks remain outside this local acceptance. Next master prompt: F14 invoices, currency and accounting records.
