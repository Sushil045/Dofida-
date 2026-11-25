# API architecture and frontend contract

Proposed REST surface, 2026-10-31. This is a route/behavior design, not a generated or validated OpenAPI specification. Generate OpenAPI from concrete DTOs and test it during implementation.

## Conventions

Base path /api/v1; JSON; UTC ISO timestamps; UUID resource IDs; money strings plus currency. Cookie sessions for browser flows, with CSRF protection on mutations. Worker/provider ingress uses separate narrowly scoped authentication. Private responses use Cache-Control: private, no-store; caches must not store cookies, tracking responses or signed URLs.

Success: {data, meta?}. Lists: {data:[], page:{nextCursor,hasMore}} with default 20/max 100. Errors: {error:{code,message,requestId,fields?}}. Messages are safe; logs carry redacted diagnostics under requestId. Use 400 validation, 401 missing/expired identity, 403 prohibited capability, 404 absent/inaccessible private resource, 409 state/idempotency/concurrency conflict, 410 expired explicit capability where safe, 413 body limit, 415 type, 422 invalid business selection, 429 throttling and 503 transient dependency unavailability.

Idempotency-Key is required for order creation, quote acceptance, payment attempts, refunds, approval commands and delivery releases. Scope it by actor/project, method and route. Store request digest and durable result reference; same key/body returns the same result, different body gives 409. Proposed retry record window is 24 hours; business uniqueness constraints remain after expiry. Sensitive raw request bodies are never stored as idempotency records.

Mutable staff/customer commands carry expectedRevision or If-Match; stale requests give 409 with a safe current revision. Backend transitions decide state; no unrestricted PATCH status endpoint. UI route names, animation and layout are independent of these contracts.

## Route groups

| Module | Proposed endpoints | Access / outcome |
| --- | --- | --- |
| Identity | GET /auth/start; GET /auth/callback; POST /auth/logout; GET /me; POST /staff/invitations; POST /staff/invitations/accept; POST /staff/{id}/revoke | OIDC redirects validated; invitations recipient-bound; staff/admin scopes; callback creates no authority from client role fields |
| Customer membership | GET /customers/{id}/members; POST /customers/{id}/invitations; POST /customer-invitations/accept; DELETE /customers/{id}/members/{userId} | Authorized company administrator; no self-grant of studio roles; revocation scoped |
| Services/pricing | GET /services; GET /services/{slug}; GET /packages/{id}; POST /checkout/intents | Published data; pricing intent validates package revisions/options and returns server totals/expiry |
| Catalog management | POST /staff/services; PATCH /staff/services/{id}; POST /staff/packages/{id}/revisions; POST /staff/package-revisions/{id}/publish; POST /staff/brief-templates/{id}/revisions | Content/pricing permission; preserve historical purchased scope |
| Quotes | POST /quote-requests; GET /quotes/{id}; POST /staff/quotes; POST /staff/quotes/{id}/revisions; POST /staff/quote-revisions/{id}/send; POST /quotes/{id}/accept | Verified buyer for private quote; exact active revision and expiry; one resulting order |
| Orders | POST /orders; GET /orders; GET /orders/{id}; POST /orders/{id}/cancel | Verified buyer; server price snapshot; cancellation evaluated against D04 policy |
| Billing | POST /orders/{id}/payment-attempts; GET /orders/{id}/payments; POST /staff/payments/{id}/refunds; POST /webhooks/payments/{provider}; GET /orders/{id}/invoice | Finance scope for refunds; signature-only webhook ingress; invoice available only after D07 billing policy/integration |
| Briefs | GET /projects/{id}/brief; PUT /projects/{id}/brief; POST /projects/{id}/brief/submit; POST /staff/projects/{id}/brief/override | Project owner/editor; versioned schema, missing requirements and clean asset links |
| Staff projects | GET /staff/projects; GET /staff/projects/{id}; POST /staff/projects/{id}/members; DELETE /staff/projects/{id}/members/{userId}; POST /staff/projects/{id}/transitions | Assignment/management scopes; explicit reason, expected revision and readiness gates |
| Scope/progress | POST /staff/projects/{id}/scope-revisions; POST /staff/scope-revisions/{id}/activate; POST /staff/milestones/{id}/complete; POST /staff/milestones/{id}/reopen | Locked activation and sum validation; completion criteria; update audit/outbox |
| Updates | POST /staff/projects/{id}/updates; POST /staff/project-updates/{id}/publish; GET /projects/{id}/updates | Internal draft vs client publication; project-scoped projection |
| Tracking | POST /tracking/exchange; GET /tracking/summary; POST /tracking/challenges; POST /tracking/challenges/verify; POST /staff/projects/{id}/tracking/rotate; DELETE /staff/projects/{id}/tracking | Opaque scoped cookies; code-only minimal projection; verified project scope for private gallery |
| Customer gallery | GET /projects/{id}; GET /projects/{id}/deliverables; GET /deliverables/{id}/versions; GET /deliverable-versions/{id}/comparison | Owner/member/project-scoped verified session; only client-published versions; compare two authorized versions |
| Deliverable management | POST /staff/projects/{id}/deliverables; POST /staff/deliverables/{id}/versions; POST /staff/deliverable-versions/{id}/publish; POST /staff/deliverable-versions/{id}/withdraw | Assigned creative/manager; clean preview assets; explicit publication; audit withdrawal |
| Uploads | POST /projects/{id}/uploads; POST /uploads/{id}/parts; POST /uploads/{id}/complete; DELETE /uploads/{id}; GET /assets/{id}/processing | Authorized member/staff; bounded multipart grants; accepted complete schedules verification, not instant clean state |
| Media access | POST /assets/{id}/preview-url; POST /delivery-releases/{id}/assets/{assetId}/download-url | Recheck current project membership and file purpose; no raw source URLs in gallery payload |
| Reviews | POST /deliverable-versions/{id}/threads; POST /review-threads/{id}/comments; POST /review-threads/{id}/resolve; POST /deliverable-versions/{id}/approvals | Customer comment/approval grants; image/video anchors; current version/revision checks |
| Revision rounds | POST /projects/{id}/revision-requests; GET /projects/{id}/revision-requests; POST /staff/revision-requests/{id}/transitions | Explicit request and included-round entitlement; lock on consume; excess scope routes to an accepted change quote |
| Change orders | POST /staff/projects/{id}/change-quotes; GET /projects/{id}/change-orders; POST /staff/project-change-orders/{id}/activate | Same-customer change quote accepted through the existing quote endpoint; payment obligation gates scope/entitlement activation; no new project or tracking grant |
| Delivery | POST /staff/projects/{id}/delivery-releases; POST /staff/delivery-releases/{id}/withdraw; GET /projects/{id}/delivery-releases; POST /delivery-releases/{id}/archive; POST /delivery-releases/{id}/acknowledge | Release checks approvals/payment/assets; archives asynchronous; acknowledgement is not payment capture |
| Portfolio/SEO | GET /case-studies; GET /case-studies/{slug}; GET /comparisons/{id}; GET /public/sitemap-entries; POST /staff/case-studies; PATCH /staff/case-studies/{id}; POST /staff/case-studies/{id}/publish; POST /staff/case-studies/{id}/unpublish | Published public projections; explicit safe-public media copies; sitemap excludes private resources |
| Contact/location | GET /site/contact; POST /contact-enquiries; PATCH /staff/site/contact; GET /staff/contact-enquiries; POST /staff/contact-enquiries/{id}/transitions | India location plus supplied facts; bounded spam-resistant form; enquiries private |
| Policy content | GET /policies/{kind}; POST /staff/policies/{kind}/revisions; POST /staff/policy-revisions/{id}/publish | Owner-supplied versioned content; purchase acceptance references exact policy revision; no inferred legal/tax content |
| Notifications/audit | GET /me/notification-preferences; PUT /me/notification-preferences; GET /staff/audit; POST /staff/notification-failures/{id}/retry | Essential transactional messages not silently disabled; owner/operations scoped audit/retry, no secret payloads |
| Operations | GET /health/live; GET /health/ready; GET /metrics | Public health is minimal; metrics private/operations-authenticated; no environment dumps |

## Checkout intent example

Request: packageRevisionId, optionCodes[], quantity and currency. Do not accept amount, tax rate, customer ID or staff permissions from the browser. Response: intentId, immutable package revision, labeled price lines, subtotalMinor, taxMinor, totalMinor, currency, policyRevision and expiresAt. Totals stay decimal strings. Quote purchases refer to an accepted quote revision instead of independently assembling package prices.

## Tracking projections

MinimalTrackingSummary: stage, progressPercent|null, completedCount, totalCount, lastUpdatedAt and safeStageSummary. The summary contains no internal project/customer identifiers, freeform staff notes, ETA promises, filenames or signed media URLs. Field whitelisting is explicit and covered by snapshot/schema tests.

VerifiedProjectView adds project display reference, readiness blockers, estimated delivery date if published, published activity, milestone labels and a paginated gallery. Gallery item: deliverableId, title, workState, currentPublishedVersionId, versionNumber, reviewState and previewAssetId. Fetching a preview URL remains a separate authorized request. Counts distinguish completed work from awaiting review and awaiting customer input.

## Review contracts

Create thread: versionId, text and one anchor variant {kind:image,x,y}, {kind:video,timeMs}, or {kind:general}. Approval: decision (approved/changes_requested), expectedRevision and optional note. Comparison: two published version IDs belonging to the same authorized deliverable; response pairs authorized variant IDs/dimensions/durations, not internal files or cross-project records.

Publishing a new version makes it reviewable without inheriting the prior version's approval. A stale browser approving version 1 after version 2 publication receives the configured conflict/explicit historical-review behavior; default is 409 until refreshed. Review history remains intact.

## Asynchronous operations

Upload completion, media processing and delivery archive requests return 202 with a scoped job/resource reference and polling URL. Status values are queued/processing/ready/failed with safe error codes and retry eligibility. No response exposes queue internals, object credentials, scanner output or other projects. Client retries use the same idempotency key where required.

## Contract verification

Generate OpenAPI and TypeScript client contracts from the implementation. CI checks public/private DTO separation, route authentication coverage, unknown input rejection, cursor pagination, idempotency behavior and cross-project denial. Add browser-level flows later for actual payment/brief/review/tracking/delivery screens; this architecture does not invent finished UI layouts.
