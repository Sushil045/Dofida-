# F16–F18 local backend handoff

Verified on 2026-11-21 using disposable PostgreSQL and synthetic files and accounts. Foundation, integration, review and Supabase session suites passed 51/51. Backend and Next TypeScript checks passed. The initial attachment fixture omitted mandatory project and checksum fields. The corrected fixture and full rerun passed.

## F16 — Secure delivery

F16-01 passed for the local backend. Customer downloads bind the hashed ticket to its issuing session. Each original-file request rechecks current approval, release and project state, funding, clean metadata and the pinned file checksum and storage version. Files stream through the authenticated API and the same-origin Next route. Local integration covered unauthorized users, hold, refund, revoked approval, missing and rejected files, and release withdrawal. Authorized staff and upload owners retain their existing separate project-scoped access.

Original grants allow one full redemption, then authenticated single-range resume. Local full replay, resume, and denial after withdrawal passed. The API rechecks active original streams periodically. F16-03 remains open for measured in-flight termination under slow managed-storage load. F16-02 remains open for preparing the package and recovery copy before final checkout, then unlocking it from a verified final capture.

In the follow-up, migration 032 made the same verified-net-funding rule apply to standard full-payment orders. A signed synthetic capture unlocked the normal delivery fixture. An unresolved refund then blocked both new original grants and requests to resume. Active downloads now recheck the session, tracking grant and file authorization every five seconds, with a two-second deadline for each check. A synthetic slow stream closed in about seven seconds after its checks stalled. Managed-storage timing and the F16-02 prepared-release workflow still need evidence.

### Prepared release API

Migration 033 adds `POST /staff/projects/:id/delivery-preparations` for MFA-authenticated owners and managers assigned to the organization. Send the current project revision, an idempotency key and the final files. Each item names its approved version, asset, label, format and exact version in the recovery bucket. The recovery copy uses the same object key as the clean original and is created outside this API with independently managed credentials.

The API requires a verified deposit, submitted brief and completed review. It checks the immutable primary and recovery versions, byte sizes and full-object SHA-256 checksums. Storage reads run outside database locks. Before saving, the API reacquires the project and rechecks approvals, scope and funding. The insert checks that the deposit and brief still qualify. The saved record pins the final payment obligation, current project and scope revisions, exact approval IDs, file versions and recovery destination. An authorized replay returns that historical preparation even if storage is temporarily unavailable. Customers continue to see only released files.

Migration 034 binds final checkout to a specific current preparation at the configured recovery destination. The capture transaction checks project state, the brief, deposit funding, approvals and pinned files before publishing the stored manifest. A valid capture for a stale preparation is retained for reconciliation without releasing files. Clients use the existing authenticated delivery and download endpoints. The automatic path records a delivery audit event. Delivery email and inbox notices still use the existing staff release flow.

Next, run the signed-in journey on staging with provider sandbox events and verify the recovery destination’s independent failure domain, access policies and actual restore. Recovery configuration is documented in `.env.example`.

For staging, use an isolated deployment and database with migrations through 034, a studio test account and a client test account, Cashfree sandbox checkout and callback configuration, and a separately operated versioned recovery bucket. Use a disposable project and synthetic files. Confirm checkout shows the sandbox, then verify the approved manifest, captured amount, single release, file checksum, and denial for the other client. Keep credentials in staging's secret store.

## F17 — Project messaging

F17-01 and F17-02 passed locally. Project messages and edits are append-only, idempotent and recoverable by cursor. Read cursors are account-specific and move forward. Internal messages and their attachments are filtered at the database boundary and are absent from client results, including replay and attachment lookup. Image and video attachments require the author’s clean project asset and an existing preview, and attaching a file does not expose its original. F17-03 still needs signed-in plain-text rendering and managed-storage attachment checks. Mentions and the portal message interface remain open.

## F18 — Notifications

F18-02 and F18-03 passed on the implemented delivery path. The intended customer receives a scoped inbox record and the queued email links to the authenticated portal without original filenames or signed URLs. Marketing preferences default off and apply separately from transactional mail. A repeated mail key is checked before a new encrypted envelope is created. F18-01 remains open for provider suppression, rate limits and retries across event and channel types. Broader event coverage, Resend, quiet hours, digests and WhatsApp remain open.

Migrations 022–025 ran only in disposable databases. Next, build and verify F16 prepared-release payment, then complete customer-facing messaging and the F18 provider/event work. F11-03 still awaits the remaining event and export channels.
