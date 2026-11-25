# System design

Status: proposed architecture, 2026-10-31. Read README.md for open decisions.

## Goal and boundaries

Let customers buy creative services or accept a custom quote, submit a brief, track each design, review versions and receive organized final files. Staff manage assignments, milestones, client-visible updates and delivery. Public services, pricing, case studies and before/after comparisons support discovery and SEO.

This is a single studio, not a seller marketplace. Physical stock, shipping, SKU reservations, wishlists, loyalty and subscriptions are outside current scope. A reusable cross-project brand library was not selected. Financial calculations, access control and project state changes belong to the backend regardless of the frontend animation theme.

## Repository shape at implementation

```text
apps/
  api/src/
    main.ts
    config/                 # validated environment configuration
    platform/               # database, request context, authorization, errors
    modules/
      identity/             # provider callbacks, sessions, staff invitations
      catalog/              # services, versioned packages and add-ons
      quotes/               # enquiries, quote revisions, expiry and acceptance
      orders/               # server totals, immutable purchased scope
      billing/              # payment/refund adapters and webhook inbox
      briefs/               # versioned forms, submissions, missing requirements
      projects/             # membership, milestones, scope and updates
      tracking/             # scoped code exchange and progress projection
      assets/               # upload authorization, scan and download access
      reviews/              # versions, annotations, timestamps and approvals
      delivery/             # immutable releases and access checks
      content/              # portfolio, before/after, metadata and publication
      contacts/             # contact settings and enquiries
      notifications/        # templates, delivery attempts and preferences
      audit/                # security/business audit writer
  worker/src/               # outbox dispatch, media jobs, mail, reconciliation
packages/
  database/                 # schema, SQL migrations, restricted connection roles
  contracts/                # DTOs and generated OpenAPI client types
  integrations/             # storage, identity, payments, mail and scanning adapters
tests/
  integration/              # actual PostgreSQL + Redis + storage behavior
  e2e/                      # customer/staff HTTP workflows
  load/                     # approved traffic profile and latency checks
infra/                      # local services and deployment definitions
docs/backend/               # this architecture
samples/                    # isolated existing motion studies
```

This tree is planned, not scaffolded. Keep domain rules inside their module; other modules call exported application services rather than writing another module's tables.

## Identity and access

Actors: anonymous visitor, verified customer, project collaborator, assigned staff, manager, owner and narrowly scoped worker. Project membership carries review/download rights separately from the global staff role. Finance permissions are explicit; assigned creatives do not receive payment/refund or customer-account administration rights.

Every command receives a server-resolved ActorContext (actor ID, verified identity, session ID, role/permissions and request ID). Do not accept this context from request JSON or arbitrary headers. Every repository call for private records includes a scoped policy. See security.md for the permission matrix and database role controls.

Guest purchase means no password/portal-registration requirement. Verification still creates a minimal persisted buyer identity/session for ownership; an optional full profile is separate. The selected provider must support this passwordless flow or an equivalent verified-guest adapter. Never make email-only client input sufficient to claim an existing order.

## Package purchase

1. Customer requests a server-priced checkout intent using package revision IDs, allowed options and currency.
2. Server validates published availability and permitted combinations; it computes integer minor-unit totals and returns an expiring price snapshot. A package can be paused without deleting historical purchases.
   Final rate entry is scheduled after frontend completion. Until a package has an approved configured price, checkout returns PRICING_NOT_CONFIGURED; absence is never treated as zero. Development and provider-sandbox fixtures are separate from live configuration. Public services can still support enquiries without pretending an unpublished price is available.
3. Idempotent order creation stores purchased scope, unit amounts, tax lines, payment schedule and required brief revision. Client totals are never accepted as authoritative.
4. Payment creation is a recoverable external operation. Persist a pending attempt before calling the provider; use documented provider idempotency where supported and reconcile ambiguous timeouts before creating another charge attempt.
   Lock the obligation and permit at most one active/pending/unknown payable attempt, even across different client idempotency keys. A paid obligation cannot start another checkout. Store unique provider capture IDs and separate capture allocations; event deduplication alone is insufficient. A late extra capture is recorded as unallocated/excess for finance reconciliation/refund, not applied twice or discarded.
5. Verified captured/settled events satisfy configured payment obligations. Browser success screens never mark an order paid.
6. Create the project once, with a unique order-item link, before/after payment according to the workflow below. No creative work is scheduled until required payment and brief conditions are met.

## Custom quote

Enquiry -> staff draft -> immutable sent revision -> customer accepts that exact revision before expiry -> an order with a snapshot of that revision. Concurrent acceptance uses a row lock and unique accepted-revision/order constraint. A newly sent revision supersedes older outstanding revisions. Accepted scope cannot be edited by changing the source quote.

Guest email must be verified before acceptance/payment ownership is attached. A quote response or staff action cannot claim another customer's email identity.

A change quote explicitly targets an existing project owned by the same customer. Acceptance creates a change order/item and payment obligation linked through project_change_orders, plus a pending scope revision and revision-entitlement delta. It does not create a second project. Apply the new scope/entitlement only when the change's required payment/readiness policy permits activation; preserve the original scope, approvals, delivery history and tracking grant. Cancellation of a pending change does not cancel the original project. Initial quote/order items and change items have distinct purposes and constraints.

## Project lifecycle

Proposed states: awaiting_requirements -> queued -> in_progress -> in_review -> ready_for_delivery -> delivered -> completed. on_hold and cancelled are explicit side states, with saved prior state and reason. Transition permissions, timestamps and explanations are audited. Final cancellation rules remain D04.

Create the project on order confirmation so tracking can immediately explain payment/brief requirements. A readiness policy evaluates required payment obligations, brief completion and staff scheduling before allowing queued/in_progress. A payment failure changes the payment obligation; it must not silently discard uploaded briefs or work history.

Staff publish progress updates deliberately. Internal notes, tentative estimates, draft artwork and other clients' data are excluded from the customer projection. ETA is nullable and labeled an estimate; date changes retain their history and notification decision.

Deliverables have two independent dimensions:

- Work: not_started / in_progress / ready_for_review / completed.
- Review of a particular version: pending / changes_requested / approved.

A new version does not inherit approval. Approval records the immutable version ID, actor and timestamp. Rework can reopen work status while preserving earlier approvals as history. Publication, approval and payment release are separate checks.

## Progress calculation

Proposed default: each project scope revision allocates 10,000 weight units across milestones. Progress = floor(sum(completed milestone weight) / total weight * 100). Do not add arbitrary percentages to internal tasks. A milestone can require multiple deliverables, a specific approved version or an explicit staff completion criterion.

Before activating a scope revision, validate a positive total and exactly 10,000 allocated units transactionally. With no activated scope, return progress=null with a clear awaiting-plan state. A changed scope can lower the percentage; publish the reason and previous scope revision. Delivered/approved design counts remain visible independently of the overall percentage. Customer approval does not imply final file delivery.

## Reviews and delivery

Comments reference one deliverable version. Image anchors are normalized x/y in [0,1]; video comments use bounded milliseconds against server-recorded duration. Thread resolution does not grant approval. Use optimistic concurrency on approval, publication and scope changes to prevent stale actions.

Included revision rounds, permitted scope and any expiry are immutable purchase policy. Opening a revision round consumes its entitlement atomically; individual comments do not each consume a round. Staff acknowledge scope, and excess work uses a separately accepted change quote. No silent extra charge or invented default revision allowance. The customer can compare authorized published versions side by side; video comparisons use the appropriate authorized proxies and metadata.

A delivery release is an immutable manifest of clean version/file IDs, display labels, formats and checksums. It records required approvals and payment policy at release time. Authorization and current financial/access gates are rechecked for every new download URL. Revoking project access blocks new signed URLs, while already issued URLs remain usable until expiry.

Large ZIP generation is asynchronous with limits. Originals, review proxies and delivery files are separate asset variants. A generated archive contains only the authorized release manifest, never a directory glob over project storage.

## Durable events and asynchronous work

Business changes and outbox rows commit in one PostgreSQL transaction. The dispatcher claims rows in bounded batches and sends stable event IDs to the queue. Queue delivery is at least once; each consumer stores its processing key and performs idempotent writes. A dispatcher crash between enqueue and marking sent may duplicate a job without duplicating its business effect.

Jobs include upload verification, malware scanning, image variants, video metadata/proxies, delivery archives, notification delivery, payment reconciliation and retention cleanup. A media failure does not hold an HTTP request open. Queue payloads contain IDs, not customer file contents, credentials or long-lived download URLs.

Database-backed outbox/inbox records allow recovery after Redis loss. See operations.md for retries, dead letters and provider failure handling.

## Public content and search

Services, packages, case studies, comparison pairs and site contact settings have draft/published state, unique slugs, title/description, canonical path and media metadata. Published portfolio entries use explicit public copies; never expose a private asset by toggling a generic bucket ACL.

Owner-supplied privacy, service terms and cancellation/refund policy are versioned content. Record exact purchase-policy acceptance when required by the chosen flow. Invoice records preserve provider/business-approved numbers and amounts under D07; no tax calculation or legal wording is inferred from the India location. Optional analytics/cookie integrations require their own configured consent and retention behavior before activation.

Public reads support cacheable published projections and sitemap entries. Private tracking/review/account pages are noindex and authenticated where applicable. Noindex is a search preference, not authorization. Broad niche coverage does not authorize invented case studies, cities or business claims.

## Integration interfaces

These are proposed application contracts; implementations must publish concrete TypeScript types and OpenAPI definitions.

- IdentityProvider.verifyCallback(code, state, nonce, verifier) -> VerifiedIdentity.
- AccessPolicy.authorize(actor, action, resourceScope) -> AuthorizedScope or Forbidden.
- PricingService.price(selection, currency, policyRevision) -> PriceSnapshot.
- OrderService.create(actor, snapshotId, idempotencyKey) -> Order.
- ReadinessPolicy.evaluate(projectId) -> ReadinessResult with blocking requirements.
- TrackingService.exchange(code) -> MinimalTrackingSession.
- TrackingService.verifyEmail(sessionId, challengeId, proof) -> ScopedProjectSession.
- ProgressService.project(projectId, actorScope) -> CustomerProgressProjection.
- AssetService.authorizeUpload(actor, projectId, specification) -> UploadGrant.
- ReviewService.approve(actor, versionId, expectedRevision) -> Approval.
- DeliveryService.issueDownload(actor, releaseId, assetId) -> ExpiringDownload.
- PaymentAdapter.createAttempt / verifyWebhook / fetchStatus / requestRefund.
- AuditWriter.append(transaction, actor, action, target, safeChangeSummary).

## Reference decisions

The backend technology choice is a proposal because no production stack existed. Managed infrastructure reduces maintenance, but product state remains in PostgreSQL and business rules remain behind the API. Exact hosting, auth/payment providers and business rules must be settled before integration; architecture work can proceed without credentials.
