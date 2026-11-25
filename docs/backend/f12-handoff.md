# F12 Exact version approvals

Verified locally on 2026-11-21. All three local backend acceptance checks passed.

- F12-01. Only an authorized account with current client approval permission can decide. Staff and undelegated collaborators were denied. The integration suite also verified that revocation of membership blocks a previously cached approval request.
- F12-02. Decisions require the exact version and expected revision. Publishing advances the deliverable's review version number. Withdrawing that publication keeps the number in place, so earlier approvals stay historical. Publication serializes with approval, withdrawal and delivery creation on the deliverable lock. The restricted runtime cannot edit published version asset membership.
- F12-03. Approval is an explicit, idempotent client operation. Approval was tested with no payment. The delivery suite independently verified its funding and current-approval gates.

Migration 018 preserves existing approval rows and adds reviewed revision, approval terms hash and a keyed idempotency digest for new decisions. Approvals are append-only. Revocation appends a decision and reopens the deliverable. Existing API callers can omit the terms hash and use the current server terms. The version response exposes the terms and hash for callers that bind the prompt to their displayed wording. Historical rows keep their original evidence.

Verification used fresh disposable PostgreSQL clusters with restricted roles. Integration and review suites passed 36/36 combined. Backend and Next TypeScript checks passed. The first combined run lacked its expected integration database listener and the new review test hit the shared test rate bucket. The final run used an isolated listener and reset the disposable bucket before the new scenario.

The hosted schema and account configuration were untouched. The authenticated approval UI and secure approved-file workflow still require F10 and a configured test account. F11 downstream privacy and F13 full quote acceptance remain tracked independently.
