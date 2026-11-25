# Database design

Logical PostgreSQL model · 2026-10-31 · Not an applied SQL migration.

## Conventions

Use UUID primary keys, UTC timestamptz values, explicit foreign keys and non-null constraints. Add created_at/updated_at and an integer revision for mutable aggregates. Immutable snapshots and events retain creation/actor metadata. Money uses bigint minor units plus a three-letter currency; percentages/weights use integers. API serialization carries bigint money as decimal strings to avoid JavaScript precision loss.

Tables live in identity, commerce, projects, media, content and operations schemas. All schemas are private to backend roles. Browser identities are application identities, not database login roles. Do not store media blobs in relational rows.

## Relationships

```mermaid
erDiagram
  CUSTOMERS ||--o{ CUSTOMER_MEMBERS : grants
  USERS ||--o{ CUSTOMER_MEMBERS : joins
  CUSTOMERS ||--o{ ORDERS : owns
  SERVICES ||--o{ PACKAGES : offers
  PACKAGES ||--o{ PACKAGE_REVISIONS : versions
  QUOTES ||--o{ QUOTE_REVISIONS : versions
  QUOTE_REVISIONS ||--o| ORDERS : accepted_as
  ORDERS ||--|{ ORDER_ITEMS : snapshots
  ORDERS ||--o{ PAYMENT_OBLIGATIONS : requires
  PAYMENT_OBLIGATIONS ||--o{ PAYMENT_ATTEMPTS : attempts
  ORDER_ITEMS ||--o| PROJECTS : initiates
  PROJECTS ||--o{ PROJECT_CHANGE_ORDERS : extends
  ORDER_ITEMS ||--o| PROJECT_CHANGE_ORDERS : funds
  PROJECTS ||--o{ PROJECT_MEMBERS : authorizes
  PROJECTS ||--o{ SCOPE_REVISIONS : plans
  SCOPE_REVISIONS ||--o{ MILESTONES : weights
  PROJECTS ||--o{ DELIVERABLES : contains
  DELIVERABLES ||--o{ DELIVERABLE_VERSIONS : versions
  DELIVERABLE_VERSIONS ||--o{ REVIEW_THREADS : discusses
  DELIVERABLE_VERSIONS ||--o{ APPROVALS : accepts
  PROJECTS ||--o{ ASSETS : owns
  DELIVERABLE_VERSIONS ||--o{ VERSION_ASSETS : uses
  ASSETS ||--o{ VERSION_ASSETS : included
  PROJECTS ||--o{ DELIVERY_RELEASES : delivers
  DELIVERY_RELEASES ||--|{ DELIVERY_ITEMS : manifests
```

## Entity dictionary

| Group | Tables and important fields | Integrity and access rules |
| --- | --- | --- |
| Identity | users(id, status, display_name); identities(user_id, issuer, subject, verified_email); staff_roles(user_id, role) | UNIQUE(issuer, subject); never auto-link identities by unverified email; global role changes owner-only |
| Customer ownership | customers(id, billing_profile); customer_members(customer_id, user_id, role, verified_at) | UNIQUE(customer_id,user_id); users can belong to a client's company without global staff powers; invites expire and are recipient-bound |
| Sessions | sessions(token_digest, user_id, last_seen_at, absolute_expires_at, revoked_at); identity_challenges(purpose, proof_digest, attempts, expires_at, used_at) | Unique random token digests; one-use challenges; no raw cookies, OTPs or provider refresh tokens in plaintext |
| Invitations | invitations(kind, recipient_ref, customer_id, project_id, proposed_role, token_digest, expires_at, accepted_at, invited_by) | Recipient-bound and one use; scope/role allowlist per inviter; owner role cannot be self-assigned |
| Catalog | services(slug, status); packages(service_id, slug, status); package_revisions(package_id, number, currency, base_amount_minor, scope_json, brief_template_revision_id); package_options(package_revision_id, code, amount_minor, constraints_json) | Published revisions immutable; UNIQUE(package_id,number); nonnegative amounts; known currency; catalog edits cannot alter order snapshots |
| Quotes | enquiries(customer_id, submitted_scope); quotes(customer_id, kind, target_project_id, status, current_revision_id); quote_revisions(quote_id, number, scope_json, price_json, expires_at, sent_at); quote_acceptances(quote_revision_id, actor_id, accepted_at, order_id) | Initial quotes have no target; change quotes require same-customer target project; acceptance locks current revision; exactly one accepted order per quote; enforce expiry/supersession; immutable sent revisions |
| Checkout | checkout_intents(actor_binding_digest, selection_json, price_snapshot, currency, policy_revision, expires_at, consumed_order_id) | Server-calculated immutable snapshot, short expiry, buyer/session binding; consumed once under row lock; never trust browser amounts |
| Orders | orders(customer_id, number, status, checkout_intent_id, accepted_quote_revision_id, currency, subtotal_minor, tax_minor, total_minor, policy_snapshot); order_items(order_id, purpose, package_revision_id, quantity, scope_snapshot, amount_snapshot); project_change_orders(project_id, order_item_id, quote_revision_id, scope_revision_id, entitlement_delta, status) | Exactly one purchase source: checkout intent or accepted quote revision; real foreign keys; initial items create one project; change items link once to a same-customer existing project and never create another; unique order number; positive bounded quantity; exact totals; immutable confirmed amounts |
| Billing | payment_obligations(order_id, sequence, amount_minor, due_condition, status); payment_attempts(obligation_id, provider, provider_order_id, status, amount_minor); payment_events(provider,event_id, processing_state); refunds(attempt_id, amount_minor, provider_ref, status) | UNIQUE(provider,event_id); provider references unique per account; lock parent on allocation/refund; total refunds cannot exceed captured less prior refunds; browser cannot mutate billing state |
| Captures/allocation | payment_captures(attempt_id, provider, provider_payment_id, amount_minor, currency, status); capture_allocations(capture_id, obligation_id, amount_minor); refund_allocations(refund_id, capture_id, amount_minor) | UNIQUE(provider,provider_payment_id) within provider account; partial unique index allows one active/pending/unknown attempt per obligation; lock obligation/capture for allocation; allocated sum cannot exceed capture or outstanding obligation; excess capture recorded for reconciliation; refund reservation bounded by actual capture less pending/completed refunds |
| Briefs | brief_template_revisions(service_id, number, schema_json); brief_submissions(project_id, template_revision_id, answers_json, revision, completed_at); brief_asset_links(project_id, submission_id, asset_id) | Preserve the purchased template; validated schema; required clean uploads; staff overrides explicit and audited |
| Projects | projects(customer_id, order_item_id, status, active_scope_revision_id, eta_at, revision); project_members(project_id, user_id, role, revoked_at); project_updates(project_id, visibility, body, published_at, author_id) | UNIQUE(order_item_id); authorized membership; visibility enum internal/client; customer reads only published client updates |
| Planning | scope_revisions(project_id, number, status, reason); milestones(project_id, scope_revision_id, position, weight, state, criteria_json); milestone_deliverables(project_id, milestone_id, deliverable_id) | UNIQUE(project_id,number); weight >0 and <=10000; unique positions; activation validates sum=10000 in one locked transaction; frozen activated definition superseded by a new scope revision |
| Deliverables | deliverables(project_id, title, kind, work_state, position, revision); deliverable_versions(project_id, deliverable_id, number, state, published_at, revision); version_assets(project_id, version_id, asset_id, role) | UNIQUE(deliverable_id,number); versions immutable after publishing except explicit withdrawal; clean assets only; role distinguishes preview/source/final |
| Reviews | review_threads(project_id, version_id, author_id, anchor_kind, x, y, time_ms, state); review_comments(project_id, thread_id, author_id, body); approvals(project_id, version_id, actor_id, decision, created_at, supersedes_id) | Image coordinates 0..1; time >=0 and <= known media duration; append-only approval history; project-scoped compound foreign keys |
| Revision rounds | revision_requests(project_id, version_id, number, status, requested_by, scope_snapshot); revision_entitlements(project_id, policy_snapshot, included_rounds, consumed_rounds) | Included revisions snapshot from the purchase; lock entitlement when opening a round; concurrent comments cannot consume multiple rounds; excess scope needs an explicit priced change/quote, not an automatic charge |
| Media | assets(project_id, owner_id, kind, state, object_key, storage_version_id, mime, size_bytes, checksum, original_name); upload_sessions(project_id, asset_id, expected_bytes, expires_at, multipart_id); asset_variants(project_id, asset_id, kind, object_key, state, metadata_json) | Unique object keys; nonnegative bounded size; quarantine/clean/rejected state; variants inherit project access; original names never become storage paths |
| Tracking | tracking_grants(project_id, code_digest, expires_at, revoked_at, version); tracking_sessions(grant_id, token_digest, scope, expires_at); tracking_challenges(session_id, destination_ref, proof_digest, expires_at, attempts, used_at) | Unique keyed code digest; no raw codes; grant/session expiry and revocation checked on every access; minimal and verified scopes separate |
| Delivery | delivery_releases(project_id, number, manifest_digest, released_by, released_at, withdrawn_at, policy_snapshot); delivery_items(project_id, release_id, version_id, asset_id, display_name, format, checksum) | UNIQUE(project_id,number); immutable release/items; same-project relations; withdrawn releases issue no new downloads |
| Public content | case_studies(slug, status, metadata_json); portfolio_items(case_study_id, public_asset_id, sort_order, alt); comparison_pairs(case_study_id, before_asset_id, after_asset_id, labels); site_settings(revision, contacts_json); public_assets(object_key, rights_note, metadata_json) | Published slug uniqueness; before/after pairing explicit; every public asset is a clean approved public copy; contact facts supplied by owner |
| Policy content | policy_revisions(kind, revision, body, published_at); policy_acceptances(actor_id, order_id, policy_revision_id, accepted_at); invoice_records(order_id, provider_ref, number, currency, amounts_snapshot, asset_ref) | Versioned owner-supplied terms/privacy/cancellation content; acceptance tied to exact purchase policy where required; invoice integration/content remains D07, no invented tax rule |
| Communications | contact_enquiries(verified_email_ref, message, status); notifications(recipient_id, channel, template, payload_ref, dedupe_key); notification_attempts(notification_id, number, outcome, next_attempt_at) | Private enquiry data; bounded text; unique dedupe key; no tracking secrets inside operational event payloads |
| Reliability | idempotency_keys(actor_scope, operation, key_digest, request_digest, result_ref, expires_at); outbox_events(event_id, type, aggregate_id, payload, next_attempt_at, claimed_until, state); inbox_consumptions(consumer,event_id); audit_events(actor_id, action, target, safe_diff, request_id) | Unique scoped idempotency key and inbox consumption; same key/different body => conflict; leases recover after crashes; runtime cannot update/delete audit rows |

## Cross-project integrity

For every child relationship that combines project resources, use a unique parent key on (project_id,id), then a composite foreign key carrying project_id. Examples: version_assets -> versions/assets; review thread -> version; delivery item -> release/version/asset; milestone link -> milestone/deliverable. A valid asset UUID from another project must fail the database constraint as well as API authorization.

Ownership flow is customer -> order -> order item -> project. Project creation derives customer_id from its order item, never the client request. Enforce this with an insert/update invariant (trigger or a composite key chain in the migration). Brief/version/publication links follow the same project boundary. Missing authorization must not be compensated for by trusting UUID secrecy.

## Transactions and concurrency

| Operation | Transaction boundary and conflict handling |
| --- | --- |
| Accept quote | Lock quote/current revision, validate actor and expiry, create acceptance/order/outbox once; unique constraint is final safeguard |
| Create order | Scope idempotency key, validate current checkout snapshot, write immutable scope and obligations, confirm totals and commit result reference |
| Apply payment | Insert unique verified event/capture, lock obligation/attempt, verify amount/currency/account and available balance, allocate once and append outbox; late excess remains recorded/unallocated for finance; duplicate events/capture references cannot replay effects |
| Start payment attempt | Lock obligation; reject satisfied obligation; return existing active checkout/pending status across different client keys; reconcile unknown provider calls before permitting a replacement; enforce active-attempt partial unique index |
| Accept change quote | Lock target project/quote, validate same customer and active revision, create change order/obligation plus pending scope/entitlement delta exactly once; original project and grant stay unchanged until explicit eligible activation |
| Refund | Lock captured allocation; reserve refundable amount before external call; retain pending reservation across timeout; reconcile before retry |
| Assign/activate scope | Lock project, validate revision/weights/criteria and audit the active revision switch |
| Approve/publish | Check expected aggregate revision and immutable version identity; update with WHERE revision=expected; zero rows => 409 conflict |
| Release delivery | Check membership, clean variants, approvals and financial gate in one release transaction; build immutable manifest |
| Dispatch outbox | Claim bounded rows with leases and SKIP LOCKED; stable event ID; consumers deduplicate |

Use normal transaction isolation with row locks for these aggregate operations; promote specific invariants to serializable transactions only when tests demonstrate the need. Retry known serialization/deadlock errors with a bounded policy. Never hold a database transaction open while calling email, storage or payment providers.

## Initial indexes

- Unique keys listed above; foreign-key indexes are explicit, not assumed automatic.
- orders(customer_id,created_at DESC,id); projects(customer_id,updated_at DESC,id).
- project_members(user_id,project_id) and active membership/revocation lookup.
- project_updates(project_id,published_at DESC,id) filtered to client-published rows.
- milestones(project_id,scope_revision_id,position); deliverables(project_id,position,id).
- deliverable_versions(deliverable_id,number DESC); review_threads(version_id,state,created_at).
- assets(project_id,state,created_at); tracking_grants(code_digest); sessions(token_digest).
- payment_attempts(provider,provider_order_id); notifications(state,next_attempt_at) if state is stored on the notification aggregate.
- Partial unique payment_attempts(obligation_id) for active/pending/unknown states; unique provider-account capture identifiers; capture_allocations(obligation_id,capture_id); project_change_orders(project_id,order_item_id).
- outbox_events(next_attempt_at,event_id) filtered to pending/retry; leases indexed for recovery.
- Published service/case-study slug indexes; search uses PostgreSQL text search only after concrete queries require it.

Verify actual query plans with representative data and avoid speculative indexes on every JSON field. Paginated private lists use stable (timestamp,id) cursors. A tracking response uses bounded projection queries and never loads all comments/assets.

## Migrations and lifecycle

Planned migration batches: 001 schemas/roles/extensions; 002 identity/customer ownership; 003 catalog/brief templates; 004 quotes/orders/billing; 005 projects/scopes/tracking; 006 media/reviews/delivery; 007 public content/contact; 008 outbox/audit/notifications; 009 RLS policies, grants and indexes. RLS/grants must ship with the feature that exposes each table; numbers organize authored migrations, not a window in which an exposed table may remain unprotected.

CI applies all migrations to an empty database and an upgrade fixture. Test roll-forward recovery, constraints, scoped queries and runtime-role denials. Use expand/migrate/contract for populated production tables, bounded backfills and lock/statement timeouts. No destructive automatic migration on application startup. Backups and restores are in operations.md.

## Data retention

Retention periods and legal/tax needs are D05/D07 decisions. Separate transient challenges, sessions, uploads, business records, invoices, audit and media. Define purge/anonymization jobs and a deletion manifest across database, object variants, public copies and backup expiry. Deletion does not promise immediate removal from retained immutable backups; document restore-time reapplication of deletion manifests.
