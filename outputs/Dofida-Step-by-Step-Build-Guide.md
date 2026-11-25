# Dofida Step by Step Build Guide

Version 1.0 | 6 November 2026

## How to use this guide

This guide turns Dofida's full technical blueprint into bounded, reviewable feature builds. It changes the sequence, not the destination. Public website, Dofida Live, client/staff/admin experiences and every earlier advanced capability remain included.

Use the project master prompt once to establish the working rules. Then copy one feature prompt, complete its prerequisites and review its evidence before selecting the next. Section numbers organize the work; dependencies determine what is ready. A feature may need several short sessions. No page promises that a large feature is a one-day task.

Current workspace records describe an existing React/Vite frontend and partial NestJS/SQL backend. The earlier selected target is Next.js with Prisma and Supabase. F01 reconciles that difference explicitly and preserves useful work, tests and the approved visual experience. This document does not claim the current application already matches that target.

Generating this guide does not resume paused backend, integration or deployment work. When you choose and submit a feature prompt, its wording defines the local work you are asking to resume. Never use documentation generation as implicit authorization for live payments or launch.

## Retained decisions

### Selected target

Next.js on Vercel; modular NestJS API and worker; Prisma; Supabase PostgreSQL/Auth; mandatory staff MFA; private object storage; Redis/BullMQ; authorized WebSockets.

### Business and international scope

India-registered international creative agency. English launch, multilingual readiness, USD international display/INR option, quote-locked currency and client-local time zones.

### Commerce rules

Cashfree first, eligible international PayPal option and Razorpay fallback; provider activation must be verified. Deposit before production; final balance immediately before approved final-file download.

### Experience to retain

Service-first hierarchy; approved cosmic-pink shared scene, one diagonal shooting star and scroll light wave; 60/40 usability-motion emphasis; immediate navigation/skip, pause/replay and reduced/static fallbacks.

### Engineering recommendations

Mumbai-nearby API/database/Redis, AWS ECS Fargate candidate, Cloudflare DNS/API WAF, Resend email, Sentry/uptime, GitHub Actions CI and independent storage recovery. Verify commercial/regional fit before procurement.

### Open business settings

Actual prices, deposit ratio, revision allowances, deadlines, rights/source-file inclusion, refund thresholds, subscription entitlements, support calendar, archive period, tax/export treatment, domains and real contact details.

### Capacity and service targets

Blueprint test envelope: 500 client organizations, 50 staff, 1,000 active projects, 100 portal sessions, 200 sockets, 1 TB files and 2x concurrency testing. Targets need measured evidence, not marketing claims.

## Project master prompt

Build Dofida one feature at a time using Dofida Step by Step Build Guide and the full Dofida Technical Specification. Preserve the complete earlier scope and the selected Next.js, NestJS, Prisma, Supabase PostgreSQL/Auth, mandatory staff MFA, private storage, Redis/BullMQ, WebSockets and Cashfree-first architecture. Retain PayPal for eligible international payments and Razorpay as fallback. Keep subscriptions, AI briefs, 3D previews and international operations in the roadmap even when implemented later.

Start by reading AGENTS.md and the two compact resume sections in progress.md and plan.md. Inspect only relevant application code and evidence. Existing useful frontend, motion, SQL and backend work must be reused through a documented alignment plan; do not delete or restart the repository. The current Vite/SQL implementation does not silently override the selected target, and the target does not justify a blind migration. Begin with F01 unless I explicitly select another ready feature.

For the selected feature, state the outcome, prerequisites and completion checks, then implement and verify the authorized scope. If the feature is too large, split it into independently testable slices while retaining its full requirements. Finish the current slice before expanding. Report missing credentials/provider approvals clearly and continue independent local work; no fake production authentication, scanning or payment success.

Preserve the approved cosmic-pink visual direction, single-star/shared-canvas scroll transition, 60/40 usability-animation emphasis, reduced/static fallbacks and service-led customer journey. Public browsing needs no account. One user may access multiple authorized client organizations, brands and projects. Verify deposit before production and approved exact-version finals plus verified balance immediately before final download.

Keep prices, deposit percentages, revision counts, rights, subscription policies and legal/tax details configurable until explicitly approved. Keep private data tenant-isolated, secrets server-side and the payment-to-delivery boundary fail-closed. Use current official provider documentation during integration.

Update plan.md when scope changes and progress.md before/after substantial operations, with a recoverable next action. At handoff show session percentage, verified overall completed/total acceptance steps, completed work, checks, remaining work and blockers. Do not invent a project percentage from stale checkboxes. A hard usage cutoff may interrupt work; checkpoints must be current before that happens.

This prompt authorizes the selected feature's local implementation when I use it, not all features at once. It does not authorize paid services, live charges, destructive production operations or public deployment. End with the completed feature's evidence and next recommended feature for review.

## Feature build map

- F01 Project audit and architecture alignment | Foundation | Depends on None

- F02 Application foundation and database | Foundation | Depends on F01

- F03 Public website and visual experience | Core | Depends on F01, F02

- F04 Services packages and scope builder | Core | Depends on F02, F03

- F05 Portfolio case studies and publishing | Core | Depends on F03, F04

- F06 Inquiry briefs and brand asset library | Core | Depends on F04, F07, F08; files depend on F10

- F07 Identity sessions and staff MFA | Core | Depends on F02

- F08 Organizations roles and tenant isolation | Core | Depends on F02, F07

- F09 Projects milestones tasks and tracking | Core | Depends on F07, F08

- F10 Private uploads scanning and previews | Core | Depends on F07, F08, F09

- F11 Visual feedback and revision rounds | Core | Depends on F09, F10

- F12 Exact version approvals | Core | Depends on F10, F11, F13

- F13 Quotations acceptance and scope changes | Core | Depends on F04, F07, F08, F09

- F14 Invoices currency and accounting records | Core | Depends on F13

- F15 Cashfree PayPal and Razorpay payments | Core | Depends on F07, F08, F14

- F16 Final balance and secure delivery | Core | Depends on F10, F12, F14, F15

- F17 Project messaging and activity | Core | Depends on F08, F09, F10

- F18 Notifications email and optional WhatsApp | Core | Depends on F07, F17, F19

- F19 WebSockets Redis and BullMQ workers | Core | Depends on F02, F07, F08; domain modules as available

- F20 Staff administration and finance tools | Core | Depends on F07-F09, F13-F19 as applicable

- F21 Subscriptions and recurring creative work | Advanced | Depends on F04, F14, F15, F19

- F22 AI creative brief assistant | Advanced | Depends on F06, F07, F08, F19

- F23 Secure 3D and rich media previews | Advanced | Depends on F10, F11, F19

- F24 Analytics business reports and exports | Advanced | Depends on F09, F14, F15, F19

- F25 SEO accessibility and global performance | Launch gate | Depends on F03-F05; F07 onward for portal audits

- F26 Security privacy and compliance controls | Launch gate | Depends on F07-F20; before live launch

- F27 Infrastructure monitoring and disaster recovery | Launch gate | Depends on F02, F10, F15, F19

- F28 Integration acceptance and controlled launch | Launch gate | Depends on F03-F20, F25-F27; advanced gates before activation

## F01 Project audit and architecture alignment

Dependencies: None | Stage: Foundation

### Outcome

A trusted starting point that preserves useful work and reconciles the selected blueprint with the current repository.

### Build steps

- Read only current checkpoints, relevant code and linked evidence; inventory implemented, partial, example and missing features.

- Map the selected Next.js, NestJS, Prisma and Supabase target to existing Vite, SQL and backend work; plan incremental reuse and migration.

- Create a requirement-to-feature matrix, dependency list and evidence-based progress denominator without changing application behavior.

### Completion checks

- Every earlier blueprint section maps to a feature; no advanced requirement disappears.

- Existing passing work and known failures are labeled honestly; no old test result is described as a new run.

- The next feature has a bounded scope and exact verification commands.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Perform F01 as a read-only application audit plus planning updates. Preserve the current cosmic-pink frontend and tested backend/domain work. Use the earlier selected stack as the target; document Vite-to-Next.js and SQL-to-Prisma/Supabase alignment without deleting or regenerating existing work. Establish accurate completion counts and propose the next bounded feature. Do not implement that next feature in this task. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F02 Application foundation and database

Dependencies: F01 | Stage: Foundation

### Outcome

A runnable, typed foundation with reviewed schema and explicit database ownership.

### Build steps

- Establish apps/web, apps/api, apps/worker and shared contracts/config boundaries using a modular NestJS monolith.

- Validate the 47-model reference, complete relations/checks/indexes and implement Prisma migrations on Supabase PostgreSQL.

- Separate migration/runtime/worker roles, bounded pools, typed configuration, safe errors, trace IDs, health endpoints and REST/OpenAPI generation.

### Completion checks

- Clean setup/build and empty-database migration succeed in the designated local/test environment.

- Runtime roles cannot bypass row security or alter schema; Supabase auth/storage schemas remain provider-owned.

- Configuration errors fail clearly; no production database or credential is used for tests.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F02 in the selected Next.js/NestJS/Prisma/Supabase direction using the F01 reuse plan. Complete reference-schema gaps, composite tenant foreign keys and reviewed migration scaffolding. Preserve financial/audit records and existing useful SQL logic. Include explicit privileged-role separation and a documented pooling budget. Generate actual OpenAPI from implemented DTOs; do not treat the reference API inventory as already implemented. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F03 Public website and visual experience

Dependencies: F01, F02 | Stage: Core

### Outcome

An international creative-agency website with immediate service clarity and the approved cinematic identity.

### Build steps

- Build home, about, process, contact/start and legal-page shells with public navigation and a Dofida Live entry.

- Preserve the approved cosmic-pink shared scene, single diagonal shooting star, camera response and scroll-expanded light wave; reuse existing React components.

- Keep the 60 percent usability and 40 percent animation emphasis, native scrolling, skip/replay/pause, reduced motion and safe WebGL fallback.

### Completion checks

- Services and the main action are usable immediately on mobile and desktop, including keyboard use.

- No private content, fake client claim or mandatory login appears in public browsing.

- Motion has no blank-screen failure, inaccessible control or repeated canvas lifecycle leak.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F03 using the approved current visual direction and selected Next.js public-site target. Reuse rather than redesign validated components and motion unless a concrete incompatibility requires a documented adjustment. Keep service-led hierarchy, readable lower content and existing accessible motion controls. Inspect the actual rendered desktop and phone layouts. Do not restore discarded visual directions or invent brand claims. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F04 Services packages and scope builder

Dependencies: F02, F03 | Stage: Core

### Outcome

Clients understand what Dofida sells and can select a standard scope or request a tailored proposal.

### Build steps

- Model Amazon listing images, A+ content, ecommerce graphics, 2D/3D product videos, animation and advertising services.

- Build service pages, filters, versioned packages/options and a scope builder for quantities, formats, revisions and turnaround.

- Support standard-package and custom-quote paths, USD/INR display readiness and unpriced-package states.

### Completion checks

- Server and browser scope calculations agree; disallowed combinations are rejected.

- Missing approved prices never mean free checkout or an invented live offer.

- Saved scope can become a brief/quote without losing selected deliverables.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F04 as configurable service/catalog data and a working scope-builder journey. Preserve both standard packages and custom quotations. Include all previously requested creative-service categories and clear input/delivery expectations. Prices, deposit ratios and revision counts remain configuration, not assumptions. Show unconfigured prices honestly and prevent purchase until an approved billable offer exists. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F05 Portfolio case studies and publishing

Dependencies: F03, F04 | Stage: Core

### Outcome

A credible portfolio with controlled publication and useful case-study navigation.

### Build steps

- Build work/detail routes with service/industry filters, approved media, process and deliverable descriptions.

- Add draft/review/published editorial states, staff preview, publication consent and narrowly scoped public cache invalidation.

- Support supplied before/after pairs and insights content; keep clearly labeled concept samples separate from real client work.

### Completion checks

- Drafts, private originals and unauthorized media never appear in public APIs, sitemaps or caches.

- Unpublishing removes public discoverability and invalidates affected cached copies.

- Missing real work uses honest states; no invented testimonials, metrics or contact details.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F05 with provenance and publication permission on every public asset. Use only currently authorized supplied work or explicitly labeled existing concept examples; do not resurrect rejected portfolio sources. Support before/after only when matching permitted images exist. Preserve detail-route refresh, filters and accessible media. Reuse the existing missing public-content regression scenarios where still applicable. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F06 Inquiry briefs and brand asset library

Dependencies: F04, F07, F08; files depend on F10 | Stage: Core

### Outcome

A structured intake that turns an inquiry into an actionable creative brief and reusable brand context.

### Build steps

- Allow public basic inquiries without an account, with validation, abuse controls and a truthful acknowledgment.

- Implement service-specific guided questions, required-input checks, draft/submitted brief versions and scope linkage.

- Add tenant/brand-owned guidelines, logos and approved reference assets; reuse across authorized projects with provenance.

### Completion checks

- Public intake exposes no private project data and excessive submissions are bounded.

- Submitted brief versions are preserved; edits create a new version rather than changing old evidence.

- A brand-library link cannot cross tenants, bypass scanning or widen access to a private asset.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F06 with public inquiry and authenticated guided-brief flows, plus a scoped brand asset library. Capture objectives, audience, references, deliverables, deadlines and missing requirements using service-specific forms. Keep public inquiry minimal; gate private brand/brief data through F07/F08. Integrate F10 only after its security checks pass. Never acknowledge a server submission that was only stored in browser memory. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F07 Identity sessions and staff MFA

Dependencies: F02 | Stage: Core

### Outcome

Secure client and staff sign-in with server-held refresh credentials and dependable offboarding.

### Build steps

- Integrate Supabase Auth registration/invitation, email verification, sign-in, callbacks, reset/recovery and logout.

- Implement encrypted server sessions, secure host-only cookies, CSRF/Origin checks, refresh locking and expiry/revocation.

- Require staff TOTP MFA/aal2, recent MFA for sensitive actions and JWT issuer/audience/signature/expiry checks.

### Completion checks

- Wrong issuer, expired tokens, aal1 staff and disabled users cannot invoke privileged operations.

- Refresh races do not corrupt sessions; logout/suspension revokes local session access.

- Recovery cannot silently bypass MFA or expose whether an email account exists.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F07 through Supabase Auth and the blueprint server-session flow. Keep refresh tokens encrypted on the server; use a same-origin web proxy for browser business requests. Build real sign-in, refresh, MFA and recovery states without browser-stored privileged secrets. Verify current account/session status for sensitive requests. A development role selector must never authenticate production requests. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F08 Organizations roles and tenant isolation

Dependencies: F02, F07 | Stage: Core

### Outcome

One account can work across multiple organizations and brands without leaking another client's information.

### Build steps

- Model tenant memberships, client invitations, brands, project assignments and staff capabilities.

- Enforce owner/collaborator/billing and designer/manager/finance/support/admin permissions in application services and RLS.

- Use composite tenant foreign keys, transaction-local context, least-privilege roles and protected bootstrap/admin functions.

### Completion checks

- Two-tenant negative tests cover reads/writes, lists/search/counts, exports, file grants and socket rooms.

- Reused database connections cannot inherit another tenant context.

- Invitation acceptance cannot elevate a client to staff; suspension revokes access.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F08 as real database-backed authorization with active membership, project scope and required session assurance. Apply and FORCE RLS on tenant-owned tables using a non-bypass runtime role, and restrict exposed Supabase Data API access. Complete safe bootstrap and cross-tenant admin paths. Test with the actual restricted PostgreSQL role; mocked repositories are insufficient evidence of isolation. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F09 Projects milestones tasks and tracking

Dependencies: F07, F08 | Stage: Core

### Outcome

Dofida Live tells each client what is happening, what is due and what they need to do next.

### Build steps

- Build organization/brand switching, project overview/detail, assignments, milestones, task status and project timeline.

- Implement guarded project transitions, on-hold/cancellation reasons and agreed-calendar deadlines stored as UTC instants.

- Show authorized per-deliverable status and defensible progress; tracking references identify work but do not independently grant private access.

### Completion checks

- Clients see only authorized projects; staff notes and unassigned work remain restricted.

- Concurrent edits conflict explicitly; paid/approved/released states cannot be set by arbitrary metadata edits.

- Deadlines display in the viewer's zone and missing progress is not fabricated.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F09 with one identity managing several authorized projects/brands and clear next-action guidance. Preserve separate work, billing and release states. A readable tracking ID is a reference, not a password; any legacy tracking capability must be scoped, revocable and reauthorized. Keep deposit-controlled production transitions ready for F15 and do not simulate paid status. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F10 Private uploads scanning and previews

Dependencies: F07, F08, F09 | Stage: Core

### Outcome

Clients and staff can exchange files without exposing unscanned content or valuable originals.

### Build steps

- Create quota-bound upload intents and resumable uploads into private quarantine; use immutable random keys.

- Seal bytes before malware/type/size/checksum validation; isolate conversion with no network and bounded resources.

- Promote verified bytes to clean storage and create authorized watermarked/low-resolution derivatives with clear processing states.

### Completion checks

- Late URL reuse cannot overwrite a scanned or promoted object.

- Unsafe types, archive bombs, oversize resources and converter timeouts fail safely.

- Cross-project/tenant preview and original-file requests disclose no unauthorized bytes.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F10 using private Supabase Storage or the approved private adapter aligned in F01. Validate actual object metadata and magic-byte type, not client claims. Copy to a sealed key before scanning and verify the same checksum on promotion. Separate public published media from private originals. Use explicit test scanners only in isolated tests; never label a mock scan as production protection. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F11 Visual feedback and revision rounds

Dependencies: F09, F10 | Stage: Core

### Outcome

Clients give precise feedback while purchased revision allowances remain clear and auditable.

### Build steps

- Add image coordinates, PDF pages, video timestamps, threads, mentions, resolution and revision history.

- Separate draft comments from consolidated submitted rounds; atomically consume one allowance per idempotent submission.

- Classify included revision, defect correction and paid scope change; support version comparisons.

### Completion checks

- Repeated/concurrent submission consumes one round; exhausted allowances cannot be bypassed.

- Defect correction and paid additional scope follow explicit agreed rules.

- Internal comments never appear in client responses, emails, exports or shared event payloads.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F11 against immutable asset versions. Build usable anchored feedback and side-by-side/version comparison where formats support it, with a clear consolidated revision submit action. Keep allowances derived from accepted scope, not hardcoded examples. Add conflict and retry handling. Route additional work to F13 instead of silently expanding the project. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F12 Exact version approvals

Dependencies: F10, F11, F13 | Stage: Core

### Outcome

A designated client approves the exact creative version that will be delivered.

### Build steps

- Record approver, version, accepted terms hash, time and idempotency evidence.

- Protect approval/revocation with current permissions and expected-version checks.

- Invalidate affected approvals and unreleased manifests when creative content changes; preserve history.

### Completion checks

- Staff and undelegated collaborators cannot approve for the client.

- A stale review cannot approve a newer unseen version.

- Approval is independent of payment and is never inferred from client silence.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F12 as an explicit client decision bound to the exact deliverable version and commercial terms. Store immutable evidence, validate approver delegation, and return a conflict when the reviewed version is stale. Creative replacement must require renewed approval before an affected release. Do not treat completion, a message, preview download or lack of response as approval. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F13 Quotations acceptance and scope changes

Dependencies: F04, F07, F08, F09 | Stage: Core

### Outcome

Every project has an unambiguous accepted offer and a safe path for extra work.

### Build steps

- Create versioned draft/sent quotes with deliverables, currency, taxes, revisions, deadlines, rights and expiry.

- Accept exact quote/terms versions with recorded evidence; preserve immutable commercial snapshots.

- Support custom inquiries, standard-package offers, supersession and separately accepted change orders on the original project.

### Completion checks

- Expired/superseded quotes and conflicting accepts fail predictably.

- Idempotent acceptance creates the intended obligation only once.

- Scope amendments never silently rewrite purchased work or generate duplicate projects.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F13 for standard-package and custom quotation paths with exact accepted terms. Currency/amounts lock at acceptance; deposits and revisions remain quote configuration. Validate server totals, ownership, expiry and version before idempotent acceptance. Additional paid work extends the proper existing project only after acceptance and required payment, preserving earlier evidence. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F14 Invoices currency and accounting records

Dependencies: F13 | Stage: Core

### Outcome

Billing accurately represents deposits, final balances, taxes and currency without double-counting revenue.

### Build steps

- Use integer minor units, currency exponent rules and decimal-string JSON; separate invoice and settlement currencies.

- Create invoice/payment-request snapshots, fiscal numbering and accountant-configurable tax/export treatment.

- Implement receipts, allocations, allocation reversals, balanced ledger batches and immutable adjustment/credit-note records.

### Completion checks

- Deposit plus final obligations equal the agreed total without billing the full project twice.

- Currency rounding and totals are deterministic; fees/FX/net INR settlement are separate facts.

- Refund/dispute overlap cannot reverse one allocation twice.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F14 with the blueprint invoice/allocation/ledger model and reviewed constraints. Keep accountant-dependent GST/export/LUT behavior configurable and clearly pending review; foreign currency alone does not establish tax exemption. Preserve issued snapshots and use compensating adjustments. Write meaningful money, allocation and concurrent reversal tests before enabling financial mutation paths. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F15 Cashfree PayPal and Razorpay payments

Dependencies: F07, F08, F14 | Stage: Core

### Outcome

Collect verified deposits and balances through the selected India-compatible provider strategy.

### Build steps

- Build Cashfree first, eligible international PayPal through one defined route, and a separately activated Razorpay fallback adapter.

- Implement server-priced hosted checkout, attempt idempotency, pending/unknown recovery and merchant/country/currency capabilities.

- Verify provider-specific raw-body events into a durable inbox; handle refunds, disputes and daily settlement reconciliation.

### Completion checks

- Redirects/authorization alone never mark paid; captured amount/currency/order/merchant must match.

- Duplicates/out-of-order events allocate once; failed attempts cannot undo captured success.

- Uncertain charges are reconciled before gateway fallback; India domestic PayPal is not offered.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F15 Cashfree-first with PayPal international option and Razorpay fallback, all behind verified merchant capabilities. Use provider-specific signature verification and idempotent server reconciliation, not a generic webhook assumption. Prove duplicate capture, timeout, delayed event, refund and dispute cases in sandbox. Activate project production only when required deposit allocations are verified. Do not process real charges in this task. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F16 Final balance and secure delivery

Dependencies: F10, F12, F14, F15 | Stage: Core

### Outcome

The client pays the remaining balance immediately before downloading the approved final package.

### Build steps

- Package exact approved clean bytes, checksums and recovery copy before showing the final-balance request.

- Pin release-to-invoice requirements and evaluate net verified payments, current approvals, file readiness and holds transactionally.

- Use hashed expiring user-bound grants, atomic redemption, authenticated resumable streams and revocation-aware Range handling.

### Completion checks

- Unpaid, unapproved, dirty, missing, stale, held or unauthorized releases return zero final bytes.

- A verified balance unlocks the prepared release without duplicate payment or manual paid toggles.

- Replay fails; legitimate resume succeeds; relevant holds/refunds/revocations stop future requests and bound in-flight termination.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F16 as the central pay-before-final-download rule. Keep work approval separate from billing, prepare the package first and evaluate the release-specific obligations again at grant, redemption and stream access. Do not expose public originals or describe bearer signed URLs as one-time/revocable. Test concurrent redemption, refund reversal, membership removal and Range resume. Explain that already downloaded bytes cannot be recalled. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F17 Project messaging and activity

Dependencies: F08, F09, F10 | Stage: Core

### Outcome

Clients and staff collaborate in one reliable project conversation with appropriate visibility.

### Build steps

- Implement durable project messages, scanned attachments, mentions, safe text rendering and edit history.

- Maintain per-user read cursors and deduplicate client mutation IDs before acknowledging.

- Expose tenant/project-filtered activity for reconnect recovery; keep presence ephemeral and nonessential.

### Completion checks

- Retries do not duplicate messages and a disconnected user can recover persisted activity.

- Internal messages stay outside all client channels.

- Untrusted message content cannot execute script or bypass attachment policies.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F17 as durable REST-backed messaging with visibility defined by current membership and role. Preserve drafts safely without caching private files or auth tokens offline. Build clear pending/failed/retry states, unread indicators and an activity cursor that can be used by F19. Avoid presenting optimistic local text as successfully delivered before persistence. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F18 Notifications email and optional WhatsApp

Dependencies: F07, F17, F19 | Stage: Core

### Outcome

The right person learns about required actions without receiving sensitive attachments or duplicate spam.

### Build steps

- Build in-app inbox/preferences and event-derived invitation, review, approval, payment, deadline and delivery notices.

- Use a Resend adapter, versioned templates, authenticated sending domain and verified bounce/complaint handling.

- Add local-time digests/quiet hours and optional consented WhatsApp with approved templates where required.

### Completion checks

- Recipient/event/channel keys prevent duplicates; retries respect suppression and rate limits.

- Emails link to the authorized portal rather than exposing final originals or private signed URLs.

- Transactional/security and marketing preferences remain distinct.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F18 using committed domain events, durable delivery attempts and a provider adapter. Support time-zone-aware reminders and recipient-only inbox access. Keep security/billing obligations available even if marketing is declined. Add WhatsApp only as an optional opt-in capability; never make it the only action channel. Missing email credentials must produce an explicit unavailable/test state, not a false sent confirmation. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F19 WebSockets Redis and BullMQ workers

Dependencies: F02, F07, F08; domain modules as available | Stage: Core

### Outcome

Responsive updates and background work remain recoverable when processes or networks fail.

### Build steps

- Implement committed outbox, per-consumer effect deduplication and rebuildable BullMQ dispatch with persistent no-eviction Redis.

- Separate scanning/preview/package/billing/notify/reporting queues with bounded concurrency, retries, failure review and graceful shutdown.

- Add one-time socket tickets, authorized rooms, minimal versioned events, revocation, Redis fanout and REST gap resynchronization.

### Completion checks

- A crash after a side effect cannot double-charge, double-credit or double-deliver the effect.

- Queue loss is recoverable from durable state; Redis is not the payment/approval authority.

- Unauthorized joins/revoked sessions leak no events; reconnect storms are bounded.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F19 with the selected Redis/BullMQ and NestJS WebSocket architecture, preserving reusable existing PostgreSQL outbox logic through an explicit migration boundary. REST remains authoritative for durable commands. Apply current tenant/visibility checks to every room and event audience. Test worker kill/replay, Redis outage and socket revocation before calling realtime or job recovery complete. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F20 Staff administration and finance tools

Dependencies: F07-F09, F13-F19 as applicable | Stage: Core

### Outcome

Dofida staff manage production and finance without unrestricted or invisible privilege.

### Build steps

- Build assigned work, capacity/review queues, project assignment, service/content controls and scoped support access.

- Provide invoice/reconciliation/refund screens, merchant feature settings and role/member administration.

- Require recent MFA, reason/evidence, append-only audit and separate reviewer thresholds for sensitive finance operations.

### Completion checks

- Designer/support cannot approve as a client, issue unauthorized refunds or change their own privileges.

- Cross-tenant admin access is explicit, purposeful, scoped and auditable.

- Refund review and role changes retain evidence and revoke affected access promptly.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F20 role-specific staff/admin tools using existing application services, never separate weak admin-only business rules. Keep private creative and billing visibility least-privilege, protect the last organization owner and require independent review where policy demands it. Add operational job visibility and safe authorized replay controls. Do not build silent client impersonation or bypass payment-to-delivery checks. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F21 Subscriptions and recurring creative work

Dependencies: F04, F14, F15, F19 | Stage: Advanced

### Outcome

Recurring plans sell defined creative capacity with reconciled billing and clear cancellation terms.

### Build steps

- Version plans with currency, price, allowance, active-request limit, revisions, rollover, pause and cancellation terms.

- Implement mandates, unique billing cycles, invoices, verified paid entitlements and dunning/grace states.

- Support explicit proration/credit rules and honest manual monthly invoices if recurring activation is unavailable.

### Completion checks

- A mandate alone cannot credit work; duplicate renewal events cannot double-credit capacity.

- Failed renewal does not block unrelated previously purchased releases.

- Cancellation timing and outstanding obligations match the accepted plan.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F21 behind a feature flag without dropping it from the full scope. Model immutable plan versions and an entitlement ledger linked to verified paid cycles. Validate exact recurring method/currency support for the merchant before activation. Keep pricing, grace and rollover policies configurable until approved. Test duplicate cycle, failed renewal, cancellation and downgrade/proration cases using sandbox or explicit local test adapters. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F22 AI creative brief assistant

Dependencies: F06, F07, F08, F19 | Stage: Advanced

### Outcome

Clients draft better briefs while humans retain control of scope, prices and business actions.

### Build steps

- Add consented provider requests with redaction, prompt/model provenance and validated structured draft output.

- Generate goals, audience, deliverables, style constraints and missing questions for client editing and staff review.

- Enforce per-request/tenant/global spend and size caps, timeouts, injection resistance and a kill switch.

### Completion checks

- Declining consent or model outage leaves normal intake fully usable.

- Untrusted reference text cannot trigger payments, role changes, approvals, arbitrary fetches or releases.

- Tests check grounding, privacy, uncertain claims and budget exhaustion.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F22 as an optional server-side assistant, not an autonomous agency operator. Record consent and current provider data terms; do not send private originals by default. Validate typed output and require human acceptance before a brief becomes submitted scope. Do not invent prices, deadlines, conversion promises or rights. Keep the model adapter interchangeable and account for actual usage without logging raw private inputs. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F23 Secure 3D and rich media previews

Dependencies: F10, F11, F19 | Stage: Advanced

### Outcome

Clients can inspect approved preview derivatives and annotate them without exposing production sources.

### Build steps

- Generate sanitized GLB/glTF derivatives with bounded geometry/textures and blocked external resource URIs.

- Lazy-load the viewer and supply poster/turntable, low-bandwidth, keyboard and GPU-failure alternatives.

- Bind camera/mesh feedback to model versions; authorize every derivative and isolate conversion.

### Completion checks

- Malformed models, remote textures and resource exhaustion are contained.

- Viewer code does not inflate ordinary public initial bundles.

- Preview extraction limitations are stated honestly; original source access follows F16.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F23 with a narrow supported model format and separately optimized previews. Block arbitrary scripts/plugins and external texture fetches, enforce byte/triangle/material limits and retain graceful fallbacks. Ensure camera-pose annotations reference the exact model version. Use watermarks/decimation where useful, while acknowledging that browser-rendered data can be extracted. Do not claim WebGL viewing provides DRM. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F24 Analytics business reports and exports

Dependencies: F09, F14, F15, F19 | Stage: Advanced

### Outcome

Dofida can understand demand, delivery performance, revenue and costs without exposing client content.

### Build steps

- Define public/portal events for inquiries, review latency, revisions, capacity, payment verification and successful delivery.

- Build tenant-safe aggregates and finance-only booked/invoiced/captured/refunded/fee/net-settlement reporting.

- Add asynchronous audited exports, consent-aware analytics and per-project AI/media/egress cost tracking.

### Completion checks

- No brief/message bodies, private filenames, tax IDs or tokens enter general analytics.

- Native currencies remain separate; converted summaries disclose source/rate/date.

- Reports and exports enforce the same tenant boundaries and expiry controls.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F24 with documented KPI definitions and aggregate/read models that do not overload transactional workflows. Reconcile financial summaries to ledger/invoice facts and distinguish quoted value from captured cash and settlements. Implement redaction before telemetry leaves the process. Exports are authorized jobs with private expiring retrieval, not publicly cached downloads. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F25 SEO accessibility and global performance

Dependencies: F03-F05; F07 onward for portal audits | Stage: Launch gate

### Outcome

International visitors can find and use a fast website, while authenticated journeys remain accessible.

### Build steps

- Implement public metadata/canonicals, sitemap/robots, structured data from real facts, social cards and multilingual-ready routes.

- Meet WCAG 2.2 AA core journeys with keyboard/focus, readable errors, captions, zoom, reduced motion and static alternatives.

- Optimize images/fonts/chunks, tenant-safe data fetching and regional tests while keeping strict private no-store boundaries.

### Completion checks

- Target public p75 LCP <=2.5 s, INP <=200 ms and CLS <=0.1 with synthetic/field evidence labeled separately.

- Measure India/Europe/North America and document portal/server latency and 2x workload results.

- Auth, billing and private files never enter shared public caches or indexing.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F25 against the selected global delivery architecture and current visual experience. Keep public content cacheable and all authenticated/security-sensitive responses private and no-store. Measure rather than assert performance; separate synthetic laboratory results from field data and GPU claims. Preserve client-local time zones and accepted currencies. Do not add a read replica to the final-payment authorization path. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F26 Security privacy and compliance controls

Dependencies: F07-F20; before live launch | Stage: Launch gate

### Outcome

Technical safeguards and accountable business review protect clients and the India-registered agency.

### Build steps

- Threat-model tenant/payment/file boundaries; add CSP, CSRF/SSRF/XSS controls, rate limits, secret/dependency scans and scoped production access.

- Implement consent, privacy requests, retention/legal holds, audit integrity, processor records and deletion across storage/backup lifecycles.

- Prepare India tax/export, DPDP commencement, CERT-In logging/reporting, international DPA/transfer and hosted-checkout PCI review with responsible specialists.

### Completion checks

- No critical/high exploitable launch issue remains unresolved; lower exceptions have accountable owners.

- Deletion respects statutory finance retention; restored backups do not silently resurrect erased access/data.

- Legal/provider review is evidenced and dated rather than inferred from code or marketing claims.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F26 technical controls and review checklists while routing legal/tax determinations to the appropriate reviewer. Revalidate current official obligations before launch. Provide India-region log retention and incident-contact/reporting workflow per applicable requirements. Scrub telemetry at source and test realistic cross-tenant, upload, webhook and admin abuse. Do not represent a checklist as legal certification or successful penetration testing. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F27 Infrastructure monitoring and disaster recovery

Dependencies: F02, F10, F15, F19 | Stage: Launch gate

### Outcome

Dofida can operate, recover and control costs when providers or infrastructure fail.

### Build steps

- Prepare Vercel frontend and Mumbai-oriented managed API/worker compute near Supabase and Redis, with TLS, WAF, private networking and versioned configuration.

- Add Sentry/redacted traces, uptime/payment/queue alerts, cost limits, independent object backups and database PITR where supported.

- Test restore, manifest consistency, queue rebuild and provider reconciliation; record operating owners, incident runbooks and resource budgets.

### Completion checks

- Demonstrate approved RPO/RTO through a timed drill; a database backup is not a file backup.

- Approved release bytes have an independent checksum-verified recovery copy before final-balance request.

- No recovered queue replays a charge blindly; plan costs/regions are verified before purchasing.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F27 deployment preparation and recovery procedures without buying or publishing services. Treat Mumbai placement as a measured/procured target, not blanket India residency for all vendors. Keep database/storage recovery separate, reconcile transactions after restore and verify tenant/payment gates before reopening writes. Use the blueprint proposed 15-minute transactional RPO and 4-hour core RTO only if configuration and drills can prove them; otherwise record the actual approved target. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## F28 Integration acceptance and controlled launch

Dependencies: F03-F20, F25-F27; advanced gates before activation | Stage: Launch gate

### Outcome

A complete client journey and operational handover establish what is actually ready to launch.

### Build steps

- Exercise inquiry -> quote -> deposit -> production -> review/revisions -> approval -> package -> final balance -> secure download.

- Build CI, migration replay/OpenAPI checks, isolated staging, canary/rollback, compatible event deployment and feature-specific kill switches.

- Complete AC01-AC20, risk ownership, pilot-client review, authorized low-value live payment/refund/settlement checks and support handover.

### Completion checks

- Core release meets AC01-AC19 with explicit evidence; each advanced feature meets AC20 before enabling.

- No sandbox/example or disabled feature is labeled live; no destructive migration or public release happens without authorization.

- Owner documentation covers setup, secrets custody, monitoring, backups, support and known limitations.

### Copy ready feature master prompt

Read AGENTS.md, Quick resume in progress.md and Active roadmap summary in plan.md, then only the relevant blueprint and handoff. Implement F28 as focused integration and launch preparation. Review all earlier feature evidence, resolve gaps with meaningful tests and run the full approved client journey. Prepare rollback and expand/contract migrations. Keep unfinished advanced features clearly disabled but on the roadmap. Ask for public-launch authorization only after a concrete tested staging result and reviewable release checklist exist; do not process live charges or deploy publicly merely because this prompt was selected. Implement only this selected feature and necessary prerequisites already authorized; do not expand into adjacent features. Verify meaningful success, failure and authorization cases. Update plan.md and progress.md with files, actual checks, blockers and exact next action. Report session percentage and verified overall acceptance-step counts; label an unestablished baseline honestly. Never expose secrets, invent business approvals, purchase services, make real charges or publish without authorization.

## Full blueprint coverage

- 1 Decisions and boundaries: F01, F02; decision register

- 2 Product surfaces and user journeys: F03-F09, F17, F20

- 3 System architecture: F01, F02, F19, F27

- 4 NestJS module responsibilities: F02; domain features F04-F24

- 5 Data model and Prisma strategy: F02, F08, F14

- 6 Authentication and session security: F07

- 7 Authorization and tenant isolation: F08, F20

- 8 Project workflow and commercial invariants: F09, F11-F16

- 9 Billing and payment design: F13-F16, F21

- 10 Secure file upload and delivery: F10, F16, F23

- 11 REST and OpenAPI contract: F02; every implemented domain feature

- 12 WebSockets and event contracts: F17, F19

- 13 Redis BullMQ and durable jobs: F19

- 14 Messaging and notifications: F17, F18

- 15 Subscriptions and recurring work: F21

- 16 AI brief assistant: F22

- 17 3D and rich previews: F23

- 18 Analytics and operational reporting: F24

- 19 Global performance and service targets: F25, F27

- 20 Infrastructure and environment configuration: F02, F27, F28

- 21 Security privacy and compliance: F14, F26

- 22 Observability recovery and incident response: F26, F27

- 23 Test strategy: Every feature; integration gate F28

- 24 Release acceptance criteria: Every feature; AC01-AC20 in F28

- 25 Deployment and launch runbook: F27, F28

- 26 Phased delivery plan: Build map and F01-F28

- 27 Risks and decision register: Decision/risk appendix; F26-F28

- 28 Implementation handover and source notes: F01, F28; bundled full reference

## Risks and owners

- Merchant activation: Apply early; keep sandbox and live capability separate. Founder/finance owns readiness.

- Cross-tenant exposure: Composite keys, RLS, endpoint/socket checks and restricted-role negative tests. Backend/security owns proof.

- Payment ambiguity: Durable inbox, unique capture identities, invoice locks and reconciliation before fallback. Finance/backend owns resolution.

- File compromise or leakage: Sealed scans, isolated conversion, immutable manifests and authenticated revocable transfers. Platform/security owns controls.

- Scope/revision disputes: Exact accepted quote terms, explicit changes and version-bound approvals. Project manager owns records.

- Lost files or inconsistent restore: Independent object copies plus database recovery and payment reconciliation drills. Operations owns evidence.

- Global latency and media cost: Measure regional journeys, queue/egress budgets and bounded previews. Platform owns budget/performance.

- AI/3D misuse: Consent, spend caps, no privileged model actions, sanitized bounded viewers and fallbacks. Feature owner owns kill switch.

- Business/legal uncertainty: Accountant/legal review and current provider confirmation before real billing. Founder owns unresolved decisions.

## Completion and handoff rules

Session percentage is completed agreed session tasks divided by total session tasks. Overall percentage is verified distinct acceptance steps divided by all current distinct acceptance steps. Partial, blocked, paused and unverified steps stay unfinished. Scope changes update the denominator and explain any drop. Never average feature percentages or count a page as a working production feature. Reconcile the existing roadmap before establishing the first overall baseline.

At every checkpoint record current feature/slice, authorization, last verified result, changed paths, unfinished commands, blockers and the exact next action. Use the compact resume sections; do not reload the full history or rerun unrelated tests.

## Source and status

Based on Dofida Technical Specification version 1.0 dated 6 November 2026, the current plan/progress checkpoints, the focused backend handoff and approved frontend direction. The full original technical specification is included in the companion bundle. This guide does not activate a provider, certify compliance or prove application completeness.
