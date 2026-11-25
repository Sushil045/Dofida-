# Creative-services backend implementation plan

> **For agentic workers:** Use superpowers:executing-plans for inline implementation after the architecture/implementation scope is accepted. This is a proposed sequence, not authorization to choose paid providers or deploy.

**Goal:** Implement the agreed service-purchase, project tracking, review and delivery workflows with verified security and operational behavior.

**Architecture:** Modular monolith with separate API and worker processes, transactional PostgreSQL and private media storage. Module events use a durable outbox/inbox; external integrations use adapters and reconciliation.

**Tech Stack:** Implementation uses Node 24, TypeScript, NestJS 12, PostgreSQL 18 and explicit SQL migrations, with PostgreSQL durable jobs/rate counters initially. Private S3-compatible storage, configurable OIDC/payment adapters and OpenAPI remain the integration direction. Dependencies are pinned; production providers are not configured. See [handoff.md](handoff.md) for current progress; task acceptance lists below remain incomplete.

**Spec:** [README.md](README.md), [architecture.md](architecture.md), [database.md](database.md), [security.md](security.md), [api.md](api.md), [operations.md](operations.md).

## Global constraints

- All phase IDs retain their broad historical purpose in plan.md; implementation order is P02 -> P03 -> P04 -> P05 -> P06 -> P07 -> P12 -> P13 -> P08 -> P14 -> P09 -> P10 -> P11.
- Private project access is server-authorized; no customer identity or money total is trusted from client input.
- Money is integer minor units plus currency, serialized as decimal strings. Times are UTC; immutable versions/snapshots remain historical truth.
- Code-only tracking is minimal by proposed default; previews/review require verified project scope. D02 must be resolved before shipping that behavior.
- Staff MFA, transaction-local authorization context, runtime DB role restrictions, safe media processing and redacted logs are launch requirements.
- Do not expose a table until its grants/policies and negative access tests ship with it. Do not use production credentials in tests or commit secrets.
- No physical inventory/shipping implementation. No final UI/layout choice is implied. Keep animation samples intact.
- Configure D01-D07 before their integrations or public business promises. Infrastructure and performance targets require actual verification.
- Final price amounts are entered after frontend completion (P10), before live launch (P11). P04-P09 build/test configurable pricing with explicit synthetic sandbox fixtures; missing amounts block live checkout rather than defaulting to zero. This scheduling decision does not defer server-side price validation or money safety.

## Review focus

1. Retrying a timed-out payment/refund must not create another financial operation; P07 owns pending-state/reconciliation tests.
2. A valid file/version UUID from another project must fail both API policy and database linking; P12/P08 own cross-project fixtures.
3. Revoked membership and reused database pool connections must not retain access; P03/P13 own per-request and context cleanup tests.
4. A scanner-approved upload must not be replaceable through a still-live upload URL; P12 owns storage version/checksum race tests.
5. New versions and altered scope must not inherit stale approvals or misleading progress; P13/P08 own revision/concurrency tests.

Each task below follows a test-first cycle during implementation: add the named failing integration scenario, observe the expected behavior is missing, implement the specified contract, rerun focused checks, then run affected type/build checks. Commit coherent changes only if version control is initialized and available; no fictional commits or passing tests.

## P02 — Executable foundation and durable jobs

Files: apps/api/src/main.ts; apps/api/src/config/environment.ts; apps/api/src/platform/database.ts; apps/worker/src/main.ts; packages/database/migrations/; infra/compose.yaml; tests/integration/foundation.spec.ts; tests/integration/outbox.spec.ts.

Produces: validated RuntimeConfig, request ID/error middleware, transaction helper with an explicit ActorContext argument, health endpoints, Outbox.append(tx,event) and Inbox.consume(consumer,eventId,handler). No production identity mock.

- [ ] Establish supported pinned versions, workspace commands and local PostgreSQL/Redis/storage tooling; fail startup on invalid config.
- [ ] Add failing tests for empty migration setup, runtime DDL/audit-write denial, health readiness on lost DB, duplicate event consumption and lost-queue replay.
- [ ] Implement restricted connections, migration lifecycle, structured redaction and durable outbox/inbox workers; isolate media job resources from API.
- [ ] Verify real PostgreSQL migrations/role denials and worker restart recovery. Proposed commands: npm run test:integration -- foundation outbox; npm run typecheck; npm run build. Create/document those scripts here before relying on them.

## P03 — Verified identities and authorization

Files: apps/api/src/modules/identity/; apps/api/src/platform/access-policy.ts; packages/database/migrations/identity-and-policies.sql; tests/integration/access.spec.ts; tests/integration/sessions.spec.ts.

Consumes: P02 transaction/config/logging. Produces: ActorContext, IdentityProvider adapter, AccessPolicy.authorize(actor,action,scope), server-side sessions and invitation acceptance.

- [ ] Add deny tests for forged role/identity, CSRF, unverified email linking, expired/revoked staff, cross-customer detail/list access and pooled-connection context reuse.
- [ ] Implement D01 provider/passwordless buyer ownership, staff MFA/invitation rules, opaque cookie lifecycle and least-privilege database policies.
- [ ] Verify with actual runtime DB roles and a provider test environment before production claims; no mock MFA in production.

## P04 — Service catalog, packages and brief templates

Files: apps/api/src/modules/catalog/; apps/api/src/modules/briefs/template.service.ts; packages/database/migrations/catalog.sql; tests/integration/catalog.spec.ts.

Consumes: P03 actor/policy. Produces: published Service/PackageRevision and immutable BriefTemplateRevision; PricingService.price(selection,currency,policyRevision) -> PriceSnapshot.

- [ ] Test unpublished package denial, invalid option combinations, price/quantity tampering, precision/rounding and preservation of older revisions.
- [ ] Implement catalog administration, publish/pause, versioned scope/options and explicit revision/turnaround fields.
- [ ] Verify published read DTOs never expose draft/internal configuration; D04/D07 values must be supplied before live pricing.
- [ ] Test that missing final pricing disables package purchase and cannot create a zero-valued checkout; retain service enquiry access while prices await configuration.

## P05 — Checkout intents and custom quotes

Files: apps/api/src/modules/orders/checkout.service.ts; apps/api/src/modules/quotes/; packages/database/migrations/quotes-checkout.sql; tests/integration/quotes.spec.ts; tests/integration/checkout.spec.ts.

Consumes: P04 snapshots. Produces: expiring buyer-bound CheckoutIntent, immutable sent QuoteRevision and accepted purchase source.

- [ ] Test expired/repriced intent, superseded quote, concurrent acceptance, same idempotency key/different body and another buyer's intent. A change quote must target the same customer's existing project and cannot create a second project/grant.
- [ ] Implement current revision locks and idempotency result records, preserving all accepted scope/price facts.
- [ ] Verify one acceptance/order source under concurrency; no provider call within the database transaction.

## P06 — Orders and project creation

Files: apps/api/src/modules/orders/order.service.ts; apps/api/src/modules/projects/project.service.ts; packages/database/migrations/orders-projects.sql; tests/integration/orders.spec.ts.

Consumes: P05 purchase source. Produces: OrderService.create(actor,snapshotId,idempotencyKey), immutable OrderItems, PaymentObligations and one Project per initial order item; ReadinessPolicy.evaluate(projectId).

- [ ] Test duplicate creates, incorrect currency/amount, source XOR constraints, project customer derivation and missing brief/payment readiness blockers.
- [ ] Implement initial-order confirmation/project creation/outbox in one transaction and audited cancellation/hold commands using D04. Change items instead create project_change_orders links, obligations, pending scope and entitlement deltas; activation preserves original project/tracking history.
- [ ] Verify retries create one project per initial order item and preserve saved work on payment failure; publish only safe client state.

## P07 — Payments, refunds and reconciliation

Files: apps/api/src/modules/billing/; packages/integrations/payments/; tests/integration/payments.spec.ts; tests/integration/payment-reconciliation.spec.ts.

Consumes: Order/PaymentObligation. Produces: PaymentAdapter, signature-verified durable PaymentEvent inbox, reconciled obligation/refund state.

- [ ] Test altered signature/raw body, wrong account/amount/currency, duplicate and out-of-order events, ambiguous external timeout and simultaneous refunds. Two requests with different keys must share one active attempt; a late second capture is recorded as excess and cannot double-satisfy the obligation.
- [ ] Implement D03 adapter sandbox, locked active-attempt uniqueness, durable unique captures/allocations, pending refund reservation, provider reference lookup and immutable event audit. Reconcile unallocated/excess capture rather than discarding it.
- [ ] Verify hosted checkout and sandbox lifecycle; redirect success alone cannot mark paid; concurrent refund reservations cannot exceed refundable capture.

## P12 — Brief submissions, private uploads and processing

Files: apps/api/src/modules/briefs/; apps/api/src/modules/assets/; apps/worker/src/media/; packages/integrations/storage/; tests/integration/uploads.spec.ts; tests/integration/briefs.spec.ts.

Consumes: project membership/template/readiness. Produces: validated BriefSubmission, AssetService.authorizeUpload, clean immutable asset variants and scoped preview/download authorization.

- [ ] Test missing required answers, stale template/revision, oversized/type-spoofed files, archive traversal, cross-project links and post-scan object replacement race.
- [ ] Implement resumable quarantine uploads, version/checksum-bound verification, sandboxed scan/derivatives, quotas and rejected/failed states.
- [ ] Verify storage ACLs, runtime workers, failure recovery and no unscanned delivery. Recompute readiness when requirements become complete.

## P13 — Project planning and secure tracking

Files: apps/api/src/modules/projects/scopes.service.ts; apps/api/src/modules/tracking/; tests/integration/progress.spec.ts; tests/integration/tracking.spec.ts.

Consumes: project/readiness/access/assets. Produces: activated scope, milestone completion projection, TrackingService.exchange/verifyEmail and ProgressService.project.

- [ ] Test weight sum validation, null progress without plan, scope change explanation, internal update exclusion, code revocation, OTP replay/races and cross-project tracking sessions.
- [ ] Implement D02 tracking projection, safe notification envelope, scope transitions, client update publication, gallery pagination and explicit work/review states.
- [ ] Verify code-only schema contains no previews/PII; verified scope accesses only its project; grant rotation invalidates prior sessions on the next request.

## P08 — Version reviews, revision rounds and delivery

Files: apps/api/src/modules/reviews/; apps/api/src/modules/delivery/; apps/worker/src/delivery/; tests/integration/reviews.spec.ts; tests/integration/delivery.spec.ts.

Consumes: published clean versions, project scope, payment/readiness. Produces: version-bound threads/approval, revision-round entitlement and immutable DeliveryRelease; DeliveryService.issueDownload.

- [ ] Test invalid image/video anchors, unauthorized comparison pair, stale/new-version approval, concurrent revision-round requests and archive inclusion from another project.
- [ ] Implement normalized/timestamped feedback, comparison contracts, approval history, purchased revision policy, release manifest and asynchronous ZIP generation.
- [ ] Verify every new URL checks current access/payment/release state, prior signed URLs have documented expiry, and a withdrawn release cannot generate new links.

## P14 — Public portfolio, before/after, contacts and SEO data

Files: apps/api/src/modules/content/; apps/api/src/modules/contacts/; packages/database/migrations/content.sql; tests/integration/public-content.spec.ts.

Consumes: safe public media copies and content permissions. Produces: published public DTOs, explicit comparison pairs, contact settings and public sitemap entries.

- [ ] Test draft/private data exclusion, slug/canonical uniqueness, unpublish cache invalidation, missing comparison originals and abusive enquiry limits.
- [ ] Implement editorial publication and truthful supplied contact fields; retain Behance provenance and permissions notes.
- [ ] Verify sitemap contains only published public paths; metadata/media fields support the future server-rendered frontend.

## P09 — Backend readiness and operational proof

Files: packages/contracts/; tests/e2e/service-order-flow.spec.ts; tests/load/backend.js; infra/; docs/runbooks/; docs/backend/verification.md.

Consumes: all implemented modules. Produces: generated OpenAPI/client types, measured load/negative-access report, tested restore/deploy runbooks.

- [ ] Exercise standard purchase and quote purchase -> required payment -> brief -> planning -> tracked work -> revision/approval -> delivery.
- [ ] Run authorization/body/file/webhook abuse suite; empty and upgrade migrations; Redis/worker/provider failure injection and reconciliation.
- [ ] Load the documented fixture; measure p95/p99/errors/query plans with normal security enabled; fix measured bottlenecks.
- [ ] Restore database and referenced objects into isolation, reapply deletion manifests, time recovery and verify runtime access before declaring backup readiness.
- [ ] Generate/validate contracts, run type/lint/build checks and record actual unresolved limitations. No test names above are claimed to exist before implementation.

## P10 / P11 — Frontend integration and launch

Build the agreed public/customer/staff screens against verified contracts after backend readiness. Choose final tracking visuals and motion direction separately. Complete public-page SEO/accessibility/performance tests, actual provider/domain configuration, monitoring ownership, business-policy review and controlled release. Detailed frontend tasks follow approved layouts; do not replace this architecture task with another visual sample.

