# F23–F25 local handoff

Verified 2026-11-21 with disposable PostgreSQL, a stubbed clean scanner for the fixture, and the local Next.js development preview. The final backend suite passed 63/63. Backend and Next TypeScript checks passed. Migrations 027–028 ran only on disposable databases.

## F23 — Secure 3D previews

F23-01 and F23-03 passed for the supported local profile. Staff and project editors can upload a GLB through the existing quarantine flow. The worker checks the sealed object and scanner outcome, validates bounded triangle geometry and emits a separate, metadata-free GLB. It refuses textures, external URLs, embedded data URIs, extensions, truncated files, out-of-bounds accessors and non-finite coordinates. Read-only preview tickets disclose that the derivative can be saved and that production sources use the F16 delivery path. The local worker and download stream were exercised with synthetic mesh files. F23-02 remains open for a lazy-load viewer, bundle measurement, poster/turntable alternatives and mesh-aware review controls. Richer model formats and production object storage remain unverified.

## F24 — Reporting

F24-01/02/03 passed for the implemented reports. Project-stage totals use a field allowlist. Finance reports cover orders booked in a UTC date window of up to 93 days and list allocated receipts and refunded allocations by native currency. They do not perform conversion or report unavailable fees and settlement balances. Exports are bounded JSON snapshots, require recent MFA and a reason, are bound to their requesting user and organization, and expire after 15 minutes. Tests covered INR and USD separation, excluded another tenant’s USD order, replay, access revocation and expiry. Broader analytics, asynchronous exports, provider settlement facts and cost reporting remain open.

## F25 — Private responses and synthetic baseline

F25-03 passed locally. The API and web proxy mark private auth, billing and file responses as non-indexable and non-cacheable. The dev preview returned no-store and noindex for Live, business and download routes. Business and download preview calls returned 503 because hosted authentication is unconfigured. Disposable API tests exercised authenticated billing and a private file path separately. CDN and hosted verification remain open.

On local webpack development preview, headless Chromium used a 390 × 844 mobile viewport, disabled browser cache, a warmed route, and no artificial CPU or network throttling. Three measured LCP samples in milliseconds: Home 148/64/60, Work 80/64/80, Services 100/96/88. Observed CLS was zero in all nine samples. The samples are illustrative localhost measurements, not field p75, and interaction latency was not measured. F25-01 and F25-02 remain open for a production build, field/INP measurement, regional latency and 2× workload. Full WCAG and signed-in flow checks remain open.
