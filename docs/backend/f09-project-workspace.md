# F09 project workspace and tracking

Dofida Live lists the projects a verified session can read under F08. The directory includes organization and brand filters, page-by-page loading and project-specific next-action guidance. The detail view shows active milestones, authorized tasks, published deliverable status and a client-safe timeline. Its link can be opened or refreshed in the same signed-in browser. Staff-only tasks, drafts and notes are excluded from client responses. Staff with the relevant project authority can change task status through the existing same-origin proxy. Milestone definitions and project assignments continue through the existing staff endpoints.

## State and dates

- The workspace displays work, production funding and release as distinct states. A project transition cannot set payment, approvals or release. Existing delivery operations retain their own gates.
- Existing orders contain one full-order obligation. Before staff queue or start production, the database checks that the order and obligation agree, the brief is complete, and recorded capture allocations in the order currency fund the obligation after refunds. A matching contractual zero-total order is shown as having no payment due. The endpoint does not authorize a payment or treat an edited payment projection as proof.
- F15 can extend `studio.project_production_funding` to a separately identified, verified deposit allocation without making balance payment a production prerequisite. This migration adds no provider, deposit percentages or commercial policy.
- Staff supply agreed deadlines as instants with an explicit offset. The database stores them as `timestamptz`, and the portal shows the viewer's time zone. There is no invented work calendar or progress estimate. Progress uses weighted completed milestones in the active scope and is unavailable without an active plan.
- Stale writes return 409. A milestone can complete only when linked deliverables and tasks are complete. Hold, deadline and cancellation reasons remain in the audit path. The client timeline uses safe events and published client updates.

## Tracking and activation

Migration 016 adds a readable `DF-…` reference to each existing and new project. It identifies the project in the signed-in workspace and never opens a private route or exchanges for a session. In Supabase mode, new-order email carries the reference and directs clients to sign in. Staff can still rotate or revoke a separately scoped legacy summary code. The summary session expires after 15 minutes and each read rechecks the active grant. The former code-to-private-session path is removed and its prior scoped sessions are revoked by migration 016.

Replay the migration on an approved test restore before managed rollout. Run the existing domain integration suite from the application root using disposable PostgreSQL and the restricted API/worker roles. The F09 test uses a signed loopback webhook through the existing allocation path. It asserts that an obligation status edit alone cannot start work. Hosted Auth, Data API configuration, runtime migrations and F15 provider integration remain separate rollout work.

