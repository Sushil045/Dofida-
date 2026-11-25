# F11 feedback and revision workflow handoff

Updated 12 November 2026, Asia/Calcutta. User explicitly selected F11, overriding the earlier stop-before-F11 instruction for this feature only. Stop here; F12 or later features have not been authorized.

## Implemented locally

- Extended version-bound threads with general, image coordinates, PDF pages and video timestamps; anchors pin a matching clean version asset. Missing verified PDF page count fails closed. Multiple matching files require explicit selection. UI labels identify the bound file reference.
- Assigned-project mention metadata is validated; no mention email/event is sent by this feature. Replies and resolution work through authorized routes. Thread/reply bodies are append-only, with bounded discussions (100 client plus 100 internal threads per version; 100 replies per thread); excess submissions fail explicitly rather than disappearing from fixed-size lists.
- Internal staff notes and their replies are filtered by parent-bound RLS as well as application authorization. Customers cannot insert staff-only notes or access/resolve/reply to them. No note bodies enter outbox or audit summaries.
- Consolidated included revision requests lock project/allowance decisions and use existing hashed request idempotency. Changed feedback cannot silently reuse an active round; repeated keys replay the same effect even after closure. Exhaustion is enforced.
- Staff-only defect correction requests do not debit included allowance; restrictive database policies prevent customer defect insert/update bypass. Paid additional scope is not silently accepted: route returns CHANGE_QUOTE_REQUIRED and UI opens the contact/quote action in another tab while keeping entered changes. Actual accepted-and-paid scope activation belongs to the existing F13/F15 workflow, not a paid toggle in F11.
- LiveReviews is connected to each deliverable in authenticated LiveWorkspace, using the existing same-origin proxy and CSRF session helper, with stable retry idempotency keys and role-scoped UI. Comparison currently shows version summaries and authorized preview references. Actual image/video/PDF media display remains gated by F10; no source/final download bypass was added.

## Files and interfaces

Changed API: apps/api/src/modules/reviews.ts. Additive migration: packages/database/migrations/017_review_workflow.sql. Frontend: LiveReviews.tsx, LiveWorkspace.tsx, LiveAuth.tsx and scoped existing-token styles in src/styles.css. Regression: tests/review-workflow.test.ts. Plan: docs/superpowers/plans/2026-11-12-f11-reviews.md.

Relevant routes: GET /deliverables/:id/versions returns safe review_assets metadata; POST/GET /deliverable-versions/:id/threads; GET/POST /review-threads/:id/comments; POST /review-threads/:id/resolve; GET version comparison; POST/GET /projects/:id/revision-requests. Mutating round creation requires Idempotency-Key. Request classification is included/defect/paid; paid is a guarded redirect-to-quote decision, not a persisted round type. Thread visibility is client/internal; media anchor assetId is explicit when ambiguous. Data API remains restricted by prior tenant configuration.

## Verification

Initial focused regressions were RED in all four original scenarios. Migration naming was corrected to match policies introduced in migration 014. An audit test was corrected to the existing summary column. React useRef typing was corrected. Final focused test reports 7/7 (six subtests plus parent); related backend suite reports 28/28. Those counts overlap and must not be added. Nine existing frontend tests passed. Source API typecheck/backend build and Next production build passed; final Next build includes the file-label reviewer fix.

Commands: node --import tsx --test tests/review-workflow.test.ts; node --import tsx --test --test-concurrency=1 tests/foundation.test.ts tests/supabase-session.test.ts tests/tenant-authorization.test.ts tests/review-workflow.test.ts tests/storage-sealing.test.ts; npm.cmd run typecheck; npm.cmd run build; npm.cmd test --prefix apps/web; npm.cmd run build:next --prefix apps/web.

Real disposable PostgreSQL verifies concurrent retries, exhausted allowance, classification, parent-bound notes, cross-tenant denial, PDF/file anchoring and discussion limits. It applies migration 017 only to temporary test clusters. No running development/hosted database was migrated.

Browser QA used a temporary isolated Vite harness with the actual component and synthetic request results. It verified PDF-page field and saved feedback, resolution, revision history/required idempotency key, version-summary comparison and customer-only controls. This is not a hosted Supabase/real-media E2E test. The harness and its process are removed after QA. Screenshot inspection checked the scoped spacing after formatting; full authenticated mobile end-to-end review remains to be exercised with F10 integration.

Independent review found four material gaps: ambiguous anchors, no paid-scope action, silent feedback overflow and missing DB defect guard. All were addressed with regressions. Follow-up found the bound file reference absent from labels; added it and confirmed final source/build.

## Acceptance and limits

2026-11-21 Dublin follow-up: the strengthened local regression verifies that a staff note and reply remain visible to staff, stay out of customer responses, and create neither encrypted mail envelopes nor durable outbox jobs. The disposable PostgreSQL suite passed 7/7 and backend typecheck passed. Review notification delivery, shared events and report exports still require F18, F19 and F24 coverage respectively. Current overall baseline is 28/88.

F11-01 verified locally; F11-02 verified locally. F11-03 has passing current API, direct RLS, child reply and no-body-in-outbox/audit evidence, but full email/export/shared-event integration evidence awaits F18/F19/F24. Leave F11-03 unchecked, consistent with F08 downstream evidence handling. F11 acceptance 2/3 (66.7%); overall 28/85 (32.9%), increased from 26/85. F10 remains incomplete with no extra credit. This is not production readiness.

Next: do not start another feature automatically. On authorization, finish F10 secure preview integration and exercise actual media/phone workflows; add private-channel regressions when F18/F19/F24 are implemented. Migration 017 must be applied to a designated runtime only after separate authorization and compatibility review. No provider provisioning, live payment, publication or deployment occurred.
