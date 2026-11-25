# Backend implementation checkpoint

## Latest checkpoint overrides the older snapshot below

2026-10-31: user explicitly said **wait**. Feature work and testing are paused; resume only on user instruction.

- Fixed the earlier authorization-before-idempotency, scoped purchase replay and buyer-only financial permissions with RED/GREEN regressions (migration 007). Added narrow project-readiness/tracking-recipient functions. Refund events/responses now match payment, currency and amount; known PG conflicts get safe errors.
- Implemented packages/integrations/storage.ts, modules/media.ts, worker/media.ts, handler.ts and main.ts. Local one-write upload capabilities/checksums/quarantine, private versioned-S3 adapter, safe image previews, configurable fail-closed ClamAV and ffprobe/ffmpeg adapters, restricted worker-role media tests, encrypted-envelope local-mail tests, heartbeat/attempt fencing. Migrations 008/009 added. Actual scanner/video/cloud/SMTP integration remains unverified; tests inject scanner responses and use real image/file/DB processing. No scanner or video executables were found on PATH.
- Implemented modules/delivery.ts and migration 010: immutable release manifests, current approvals/brief/payment/milestone gates, client acknowledgement and audited withdrawal. Protected local downloads recheck authorization/release/payment. Delivery flow test passes. Asynchronous ZIP generation is still missing.
- Implemented draft scope milestone editing and paid change activation in projects.ts. Additional deliverables/revisions apply once on the original project; no extra project or tracking grant. Test passes.
- Full suite passed **27/27** before adding the latest content tests. Latest `npm.cmd test`: build successful, **27 passed / 2 failed**. Both failures are expected missing-route 404s in `portfolio publication excludes drafts and private originals and sitemap drops unpublished cases` and `contact APIs expose supplied India details and limit repeated enquiries`. These tests are already in tests/integration.test.ts. **Do not call the current suite green. No content module/migration was written yet.**
- On authorized resume, implement P14 portfolio/contact/SEO with separate safe public derivatives and explicit publication/provenance; satisfy those two RED tests. Then async delivery archives, staff job operations, seed/run docs/usable OpenAPI, expanded security/negative tests, basic load/recovery evidence and a fresh implementation review remain. Worker script now exists; seed script still missing. Development studio DB has not yet been migrated or API/worker persistently started.
- Automatic approval review briefly failed due usage limit; after user said resume the same test command ran successfully. No rejection was bypassed. Local PostgreSQL test connectivity still worked at the latest run.
- The rest of this document records the earlier checkpoint; its "missing media/worker/delivery" and "16 tests" statements are historical, superseded by this section.

2026-10-31, Asia/Calcutta. Read root AGENTS.md, progress.md and plan.md first. User authorized building the backend; work is incomplete. This checkpoint was requested because the session was about to end. Continue implementation without repeating architecture intake or requesting permission for ordinary local work.

## Verified now

`npm.cmd test` exited 0: TypeScript compilation succeeded; 16 tests passed, zero failed/skipped (four foundation and twelve integration tests). Integration tests execute real PostgreSQL migrations, HTTP requests and restricted-role queries against **studio_test**. This is focused evidence, not a full acceptance/security certification.

Covered behaviors: production config rejects unsafe defaults, secret redaction, exact integer amounts, schema presence, runtime DDL/audit-history denial, durable job deduplication/expired-lease recovery, health endpoints, public/private boundaries, missing-pricing rejection and total tampering, encrypted single-use email proof, concurrent idempotent order creation, cross-customer API/RLS denial, minimal code-only tracking/revocation, weighted progress/internal-update privacy, version-specific approvals/stale-version denial, concurrent revision-round accounting, signed/duplicate/excess payment captures.

## Existing implementation

- Root package.json/package-lock.json and strict tsconfig.json; pinned Node 24/NestJS 12/PostgreSQL 18 baseline. No Git repository exists; no worktree, branch or commits are claimed.
- apps/api/src/platform/: config/redaction, cryptography, PostgreSQL transaction-local actor context, access helpers, idempotency, durable outbox/inbox, rate counters, append-only audit insertions, HTTP request registry, Zod contracts/OpenAPI, origin/CSRF controls and cookie authentication.
- modules/identity.ts: email OTP, sessions/logout, configurable generic OIDC/PKCE with staff MFA checks, invitation/admin access. No actual OIDC provider or SMTP integration has been tested.
- modules/catalog.ts: service/package/template administration, immutable published package revisions, exact-money server pricing, expiring checkout intents. Missing configured prices reject checkout.
- modules/orders.ts: standard purchase, custom quotes/revisions/acceptance, immutable order snapshots, initial project/deliverable/brief/entitlement creation, tracking mail envelopes, change orders linked to the original project, unpaid cancellation.
- modules/projects.ts: assignments, project transitions/readiness, milestone scopes and activation, weighted progress, published client updates, ETA changes and design gallery.
- modules/tracking.ts: minimal code-only summary, verified scoped access, rotation/revocation. Project tracking sessions must never gain unrelated account/billing authority.
- modules/briefs.ts: guided answers, missing-field checks, asset-link checks, submission and audited manager override. Actual upload processing is missing.
- modules/reviews.ts: versions, publication/withdrawal, comparisons, image/video/general review threads/comments, approvals, revision rounds and entitlement accounting. Tests seed synthetic clean assets directly in the test DB; no real media pipeline exists yet.
- modules/billing.ts and packages/integrations/payments.ts: configurable Razorpay adapter, one active payment attempt per obligation, durable ambiguous state/reconciliation, raw-body HMAC webhooks, unique capture allocation/excess handling, reserved refunds. No live or sandbox provider calls have been verified.
- packages/database/migrations/001 through 006: domain schema, restricted roles/RLS, immutable-history guards, project INSERT RETURNING policy fix, customer version-revision permission guard, billing hierarchy policies. Applied only to studio_test so far; do not rewrite applied migrations.

## Next work, in order

1. **Harden current authorization before adding more exposed routes.** Add regression tests first:
   - Idempotency cached results currently bypass authorization performed only inside the callback. Audit all `once(...)` callers (orders, quote acceptance, approvals, revision rounds, billing). Authorize current resource/client/project permissions before returning cached results. Scoped tracking sessions share the user ID; prohibit cached account-level actions from crossing that scope. Test membership removal and scoped-session replay.
   - `studio.can_client` currently permits any client membership, including editor/viewer, and it guards financial rows. Introduce a separate buyer/authorized-finance policy, preserving project access for reviewers/editors. Test direct SQL and HTTP for viewer/editor/tracking billing denial. Project readiness should not require customers with project-only permissions to read billing rows.
   - Refund responses must be checked against expected payment ID, amount and currency/identity before marking complete. Ambiguous outcomes remain reserved for reconciliation. Add provider-adapter boundary tests without test-only bypasses in production.
   - Map known PG unique/check/FK violations to safe 409/422 errors; unexpected infrastructure errors remain generic 503.
2. **Private media/storage + runnable worker** (P12/P02): create actual local-development/private-S3 storage adapters, authorized upload sessions and expiry, strict byte/size/MIME/type validation, quarantine, fail-closed malware scanning, immutable clean-object version/checksum and safe preview derivatives. No scanner/ffmpeg executable was confirmed available; check availability. Never publish unscanned data or fabricate a clean result. Isolate video processing/resource limits in the worker. Prevent a still-live upload URL overwriting scanned content. Test cross-project references and replacement races.
3. Create apps/worker/src/main.ts. Dispatch durable mail/media/payment reconciliation jobs, reclaim lost leases, retry safely and expose failed operations to staff. SMTP requires configuration; a local ignored development inbox can support local OTP testing. No OTP/code contents in logs.
4. **Final delivery** (P08): immutable release manifest, same-project approved latest published clean assets only, payment gates, protected short-lived downloads, labeling/checklist/acknowledgement, audited withdrawal. Generate any ZIP asynchronously from manifest entries only, with safe names and size limits. Re-check access on each request; document bounded expiry of already-issued signed URLs.
5. **Finish change-order lifecycle:** paid pending scope currently has no milestone-edit endpoint or complete activation path. Allow manager preparation of draft milestones; activation must supersede scope, add agreed deliverables and apply entitlement delta exactly once to the original project, without another tracking grant/project.
6. **Public content/contact/SEO** (P14): services/case studies, publication permissions, before/after metadata, India contact setting with no invented address, enquiry handling/anti-abuse, canonical metadata, public-only sitemap and redirects. Original portfolio asset inventory is still pending; do not publish private client assets.
7. **Readiness/docs** (P09): honest run instructions and .env.example; create the missing seed script (unpriced catalog only), usable raw OpenAPI endpoint/docs, deployment/CI examples, actual basic performance measurement, maintenance/retention jobs, backup/restore drill and expanded negative/concurrency tests. Do not claim production performance or recovery from code alone.
8. Fresh whole-implementation review required by executing-plans skill: use a read-only fresh-context reviewer with the most capable available model explicitly, provide the architecture/implementation plan, this handoff, execution rulings and test evidence. Fix material findings with regression tests and rerun the full suite. No per-task implementation agents are needed.
9. Migrate the development studio DB, start API/worker and verify their actual startup after missing modules are implemented. Keep them localhost-only until security/readiness gates pass. Leave no fictional completion/branch claims.

## Local runtime recovery

- Windows PowerShell, cwd C:\sushil-p-portfolio. Node v24.21.0, npm 11.19.0.
- `npm.cmd run db:local` runs scripts/local-postgres.mjs: native embedded PostgreSQL 18 bound to 127.0.0.1:55432, studio and studio_test databases. It was left running in execution session 42824. Process/session IDs are historical; verify liveness before restarting. No system service/user was installed.
- Local DB metadata/secrets live in ignored .local/database.json and .env. Never print or copy their values into documentation. API/worker/migration roles have separate URLs. Existing scripts read the needed values.
- `npm.cmd test` builds and runs all tests. Tests use studio_test, migrate with the admin role and connect using the restricted API role. They reset only test job queues/rate buckets and generate synthetic fixtures.
- `npm.cmd run db:migrate` uses MIGRATION_DATABASE_URL from .env; development studio has not yet been migrated. `npm.cmd run dev` starts the API on 127.0.0.1:4100 once configured. Persistent API was not started; test listeners close after tests.
- package.json advertises worker and db:seed scripts, but their entrypoint files are currently missing. Implement before presenting those commands as usable.
- sharp, file-type, archiver, @types/archiver and prettier are now pinned in package.json; their actual media behavior and the new dependency audit remain unverified. Earlier dependency audit was clean before these additions.
- npm scripts/socket access have needed sandbox escalation; use purpose-specific npm commands and automatic review. Do not install global services or expose ports publicly as a workaround.
- No Docker, system psql or confirmed scanner/video tools. PostgreSQL DB-backed queue/rate counters are the documented initial alternative to Redis/BullMQ. Benchmark DB pressure before scaling.

## Boundaries retained

- Final actual prices after frontend completion. Synthetic pricing exists only in tests. Unconfigured pricing must block purchases; production credentials/providers/hosting/tax/payment policies remain launch dependencies.
- Conservative current order-policy snapshot requires payment before starting/delivery; this is an engineering baseline pending business approval, not a finalized customer promise.
- OIDC/SMTP/private S3/scanner/payment providers require real configured integration verification. Staff MFA cannot be simulated in production.
- Frontend and standalone wallet-image work remain paused. Cube is discarded. Fluid-space screenshot is palette-only, no full-design copying. Preserve samples/motion-study/ and samples/fluid-space/.
- No production deployment, publication, real customer data or live charge has occurred. The website/backend is not ready for public use.
