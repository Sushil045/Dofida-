# F27 Infrastructure monitoring and disaster recovery

Local implementation and evidence, 2026-11-21. The three production acceptance gates remain open.

## Monitoring and recovery hold

- Public liveness is independent of PostgreSQL. Readiness has a short response deadline and returns a generic 503 if PostgreSQL is unavailable.
- The owner-only `GET /staff/operations/health` endpoint returns worker heartbeat state and aggregate queue counts, including delayed work and failed jobs. It returns no job payloads. A missing or stale heartbeat requires operator review. Thresholds should be validated against the actual workload before notification routing.
- `DOFIDA_WORKER_RECOVERY_HOLD=1` starts the worker with all lanes paused and reports recovery hold. Leave restored API ingress and providers offline while assessing the restored state. This switch has to be set on every restored worker process.

## Last timed local drill

`npm run drill:recovery` used isolated temporary PostgreSQL directories and a separately copied synthetic object. The source database shut down cleanly before the snapshot. The restored database recovered the pre-snapshot reference and excluded the intentionally later marker. The separately restored file matched its recorded SHA-256. A restricted worker reported hold for all three lanes and the recovered reconciliation job stayed pending with zero attempts.

The synthetic snapshot-to-incident interval was 3.792 s. Database and file validation after the declared incident took 4.126 s. Worker-hold validation took a further 1.922 s. These are local drill timings with one synthetic object and cold copies on the same host. They do not establish a production recovery point, service recovery time, or an independent production failure domain.

Backend TypeScript and 67 disposable tests passed. The tests verified liveness versus readiness and rejected customer access to the operations endpoint. Migration 030 was applied only to disposable databases.

## Before staged recovery or procurement

1. Assign an incident owner and named backup, finance and security reviewers. Record the approved data-loss window, time-to-restore, retention requirements and maximum monthly spend.
2. Keep restored ingress offline and workers in recovery hold. Verify the schema, outstanding jobs, exact file manifests, deletion and revocation records, and storage permissions in isolation.
3. Compare pending and uncertain transactions against merchant records before reopening billing. Rebuild dispatch from committed rows and verify dedupe, email suppression and callbacks before releasing individual lanes.
4. Use a recovery object store with separate credentials and an approved failure domain. Verify the independent copy and checksum against the exact approved manifest before requesting the final balance.
5. Price actual frontend usage, API and worker capacity, managed database and PITR tier, Redis persistence, backup retention, egress and observability. Obtain approval before provisioning and confirm region availability for the selected plans.

Mumbai is documented as an available region for [AWS](https://docs.aws.amazon.com/global-infrastructure/latest/regions/aws-regions.html), [Supabase](https://supabase.com/docs/guides/platform/regions) and [Upstash Redis](https://upstash.com/docs/redis/features/globaldatabase). Check [Vercel’s regions documentation](https://vercel.com/docs/regions) alongside the selected plan. This is region discovery, with no capacity reservation, pricing approval or provider activation.

F27-01 needs the approved hosted recovery objectives and timed restore under representative load. F27-02 needs the independent production copy and F16 prepared-release gate. F27-03 needs merchant reconciliation rehearsal and the actual provider plan and budget approval.

Migration 033 now records each verified delivery recovery version in the prepared manifest. F27-02 still needs evidence from the actual independently operated bucket and a configured staging restore.
