# Performance, reliability and deployment

Proposed targets, 2026-10-31. No load test, production deployment or restoration has yet been performed. Hosting budget and expected traffic remain open.

## Performance baseline to validate

| Area | Initial target / measurement |
| --- | --- |
| Private API reads | p95 <=300 ms server latency, p99 <=1000 ms, excluding user network and external providers |
| Ordinary API writes | p95 <=500 ms, excluding asynchronous media jobs and external checkout latency |
| Tracking freshness | Active view polls every 30 seconds with jitter; stop when hidden/offline; staff changes appear within 35 seconds under baseline load |
| Baseline load | 25 requests/second for 30 minutes and 75 requests/second burst for 60 seconds across distinct customer/staff sessions; measured error rate <1% excluding deliberate denials |
| Data fixture | 10,000 projects, 100,000 deliverables, 300,000 versions and 1,000,000 activity/review rows with realistic customer skew |
| HTTP budgets | Normal private JSON response <=200 KiB; paginated lists default 20/max 100; queries bounded and checked for N+1 behavior |
| Media | Browser uploads direct to storage; API never buffers a 2 GiB video; delivery archives/transcodes run off request path |
| Public web, later | Measure LCP <=2.5 s, INP <=200 ms, CLS <=0.1 at the 75th percentile; verify against the actual frontend on representative mobile devices |
| Availability / recovery | Candidate 99.9% monthly availability, RPO <=15 minutes and RTO <=4 hours; only commit after hosting/backup tier and restore drill support it |

Targets are starting acceptance criteria, not a promise of zero failures. Load generation must obey per-client limits and model many clients; do not disable abuse controls merely to improve benchmark numbers. Repeat tests when measured bottlenecks or material workload changes justify it.

## Query and cache strategy

Use indexed scoped queries, stable cursors, explicit projections and a bounded PostgreSQL connection pool. Set statement/lock timeouts and bound transaction duration. Query plans and slow-query traces drive indexes; no read replica or search cluster before measurements warrant one.

Public published catalog/content may use CDN caching with revisioned keys, short TTLs and publish/unpublish invalidation. Prices used for purchases are revalidated in the database. Private responses and signed URLs are no-store; do not cache them in shared CDN keys. Authorization decisions and revocation-sensitive data are checked on each request. Redis is disposable cache/queue infrastructure, never the authoritative payment/project database.

Use server-rendered public content and responsive asset variants. The proposed transforming-cube opening is deferred frontend work: it plays on entry, not scrolling, and must have skip/reduced-motion/fallback access without blocking content, navigation, checkout or API readiness. No new animation implementation is part of the backend architecture task.

## Process and resource isolation

Deploy API, general worker and heavy media worker independently from the same versioned codebase. API instances are stateless apart from external session storage. Heavy jobs have CPU/memory/time/concurrency limits and no application-secret access. Limit image decoding, file expansion and video processing; return a recoverable processing failure instead of exhausting the API host.

Start with one transactional database and modest managed infrastructure. Multiple API instances require shared rate limits/session state and sufficient total connection capacity. Horizontal scaling is measured against database pool/queue pressure. High-availability claims require redundant application instances and an appropriate database/storage tier.

## Job durability and retries

Outbox rows commit alongside domain state. Dispatcher leases expire so a crashed dispatcher cannot strand work. Queue job IDs derive from stable events. Consumers use durable inbox/result records. On Redis data loss, replay eligible outbox events and reconcile pending domain jobs; do not rely solely on a sent flag that cannot reconstruct lost queue work. Retain outbox/event history until completed consumers are durable or recoverable.

Retry transient provider/network failures with exponential backoff and jitter: initial proposed attempts 5, delays 10s/30s/2m/10m/30m. Invalid input, malware and access denials are not retried automatically. Exhausted jobs enter a durable failed state and operator queue. Authorized retry records the actor and reuses the same business operation key.

Payment reconciliation and pending refund reservations survive restarts. A webhook endpoint returns success only after its verified event is durably stored; processing may continue asynchronously. Deduplication, event ordering and provider status lookups prevent late failure events from reversing captured payments incorrectly. Email delivery is at least once; deduplicate when supported and prefer an occasional duplicate notification to a lost business event.

## Failure behavior

| Failure | Expected behavior |
| --- | --- |
| Database unavailable | Readiness fails; private writes return retryable 503; no false order/payment success |
| Redis unavailable | Critical auth/rate-limited mutations fail safely or use an explicitly tested bounded fallback; outbox retains jobs; public published pages may stay available |
| Payment provider timeout | Persist pending/unknown attempt, reconcile by provider reference before another charge attempt; tell customer status is pending |
| Storage/scan outage | Keep assets quarantined/processing; retries preserve originals; no unscanned previews or deliveries |
| Media worker crash | Lease/queue retry resumes idempotently with resource limits; API and other projects remain usable |
| Email outage | Preserve notification attempt and retry; account/code recovery cannot bypass verification |
| Duplicate/out-of-order event | Same durable business result; audit retry safely; no duplicate project/order/refund |
| Failed deploy/migration | Roll back compatible application image or roll forward migration; restore only under rehearsed incident procedure |

## Environments and deployment

Separate development, staging and production databases, buckets, keys, provider accounts and callbacks. Local development uses service containers or equivalent managed test resources, synthetic data and explicit fake adapters restricted to development. Production startup rejects test identity/payment modes and missing secrets. The current machine has no detected Docker/psql command; local service tooling must be provisioned or a test database selected during foundation work.

Container images run non-root, with a read-only filesystem where possible, minimal OS packages and explicit resource limits. Pin runtime/dependency versions, commit lockfiles, scan dependencies/images, use least-privilege CI credentials and obtain production secrets at runtime. Only the HTTPS edge is public; metrics, workers, PostgreSQL and Redis remain private.

Deployment order: compatibility check -> migration job with restricted owner credential -> API/worker rollout -> readiness/smoke checks -> traffic promotion. No migration-owner credential in normal API/worker processes. Keep old and new workers compatible with event/schema versions during rollout. Feature flags allow disabling a broken integration without opening access controls.

## Observability

Use structured redacted logs, request/trace IDs and metrics for latency, error rate, query time/pool saturation, queue depth/oldest age, failed media jobs, outbox lag, webhook rejects/processing delay, payment reconciliation, email failures, disk/storage quota and rate-limit anomalies. Do not log raw tracking codes, OTPs, cookies, provider secrets, signed URLs, brief contents or asset bytes.

Alert thresholds to validate: sustained 5xx >1% for 5 minutes; oldest normal notification job >5 minutes; unprocessed payment event >2 minutes; repeated reconciliation failure; backup failure; imminent storage/pool saturation. Route alerts to a named operator before launch; a dashboard without an owner is not an incident plan.

Liveness verifies the process can respond, without dependency fan-out. Readiness checks essential dependencies with short timeouts and safe summaries. Graceful shutdown stops new jobs/requests, drains bounded in-flight work and releases leases without reporting uncommitted success.

## Backups, restoration and retention

Select encrypted automated database backups with point-in-time recovery that meet the agreed RPO. Protect backup deletion with a separate role and account controls. Enable object versioning/lifecycle and test restoring referenced files, not just database rows. Redis recovery uses durable database jobs; Redis alone is not a backup.

Before launch, restore into an isolated environment; measure recovery time, verify schema/data checks, sample authorized previews/deliveries, replay reconciliation jobs and confirm retained deletion manifests are reapplied. Define backup retention and regional failure strategy with hosting budget. Rehearse restoration at least quarterly and after significant storage/migration changes.

Incident runbooks cover leaked tracking grant/session, compromised staff access, payment mismatch, malware, storage outage and database restoration. Rotation must account for existing signed links, historical webhook secrets and versioned encryption keys. Retain audit evidence with restricted access; do not publish private incident payloads.

## Launch gates

All confirmed features mapped to tested flows; runtime-role authorization and negative file tests; empty/upgrade migrations; full payment sandbox/reconciliation; query/load budgets; successful restore drill; private-content indexing check; monitor/alert ownership; actual contact/price/policy configuration; domain/TLS configuration; approved provider accounts; honest production limitations and rollback instructions.

Performance references: [Core Web Vitals](https://web.dev/articles/vitals). Transaction/constraint/RLS behavior must be verified against the selected [PostgreSQL documentation](https://www.postgresql.org/docs/current/) and actual runtime database, not an in-memory substitute.
