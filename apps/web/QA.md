# DOFIDA frontend verification — 2026-11-05

## Current master-plan intro

One diagonal shooting star in the shared cosmic hero replaces the rejected meteor overlay. Automatic eased flight, core/halo/ribbon/fragments, scroll-controlled camera/light wave, natural fading and immediate navigation/skip. New6/6tests and build pass; browser verifies one canvas/no meteor overlay/no inert, forward star motion, scroll wave, replay reset, mobile/no overflow/runtime exceptions0. Existing service/fallback/reverse checks pass. Four frames viewed in `.taste-skill/dofida-planned-intro/`. Final build/typecheck6tests pass. Final light-sheet/camera, paused/unavailable replay checks pass; focused reviewer confirmed both availability/shared projected path findings resolved. Wave uses camera-projected endpoints/midpoint from the same star path on all aspect ratios. No old meteor module is imported or built. Previous intro restoration below is historical and rejected, not current acceptance.

## Historical rejected intro restoration (pink/fluid retained)

The initial React migration below missed the previously discussed full intro and covered the shader with black section fills. Those are now corrected; earlier visual measurements are baseline history, not a new palette audit.

- Final production build/typecheck passes;13/13 domain + reused intro timeline/budget/policy tests pass.
- Browser regression first reproduced missing automatic intro, then verified full automatic meteor descent/cloud wake/7.6s cleanup, replay/Skip, restored inert state, visible moving fluid at Services,8pointer impulses and desktop/mobile rendering without overflow. All five correction screenshots viewed.
- Main shader now uses real velocity/pressure/dye simulation at112²desktop/64²phone, plus procedural gas. Main scene pauses during intro. Fourteen low-resolution simulation passes +five main draws; full-frame CPU submission about0.31ms in final automated desktop session. Not physical GPU/FPS evidence.
- Content sections transparent; scope/footer translucent; actual form/project controls use dark readable panels. Pink no longer ends at hero.
- Original full site browser checks pass after restoration: scope focus/draft/Escape/filter/detail refresh404/mobile/reduced/noWebGL/context-loss/reverse1→0, normal runtime exceptions0.
- Final injected fluid pass failure invokes static fallback/cleanup and preserves all3services. Reviewer identified this missing error boundary and measurement exclusion; both corrected.
- Evidence: `.taste-skill/dofida-restored-motion/{checks.json,intro-falling.jpg,intro-wake.jpg,services-fluid.jpg,mobile-intro.jpg,mobile-services.jpg}`. Prior full-site checks updated in `.taste-skill/dofida-services/qa/checks.json`.
- Lazy shared Three module now742.86kB/187.51kB gzip, scene14.85kB, intro16.38kB; build warning retained.
- Force intro with `http://127.0.0.1:4173/?intro=preview&v=fluid-restored-2` (no hash). Direct `#services` entries intentionally bypass automatic intro; Watch intro in hero permits replay.

## Previous initial-frontend result (historical)


New frontend is ready for local review at http://127.0.0.1:4173/. It is not a live commerce deployment.

- Strict TypeScript + Vite production build: passed. Final scene chunk 535.52kB / 133.53kB gzip, initial application 361.99kB / 121.94kB gzip. Lazy graphics chunk warning retained.
- Domain tests: 4/4 passed. Tests first failed on the missing domain module, then passed after implementation. Invalid/deduplicated scope, draft validation, malformed/unknown detail paths, deterministic/clamped/reversible camera state covered.
- Source design lint: 0 failures, 0 warnings. Documented source exceptions only for requested atmospheric gradients, functional form/control/table boundaries and native modal backdrop.
- Final production responsive inspector: **0 failures, 2 warnings**, 1440×900 / 768×1024 / 390×844. No horizontal overflow or broken loaded images. All ten final screenshots viewed.
- Final screenshot/report directory: `.taste-skill/dofida-services/reviewed/` at workspace root. Browser interaction screenshots/JSON: `.taste-skill/dofida-services/qa/`.
- Fresh code review identified services following work and add-to-scope leaving focus above the builder. Both corrected, then independently verified in the review delta. No remaining material finding in that review.

## Browser behavior checked

Against the built production preview in installed Chrome:

- One canvas, five render calls. Procedural nebula, layered stars, additive comet core/ribbon/fragments render without runtime exceptions.
- Scope selection updates real checkboxes; service CTA focuses `#scope-title` before scrolling. Scope count announces via status.
- Brief opens native modal, downloads actual text containing selected services and explicit unsubmitted status, dismisses with Escape and restores focus. Empty scope disables progression; required description uses native validation.
- Work filter shows the appropriate study and restores all work. Related/direct detail URLs render; `/work/soft-form` refresh succeeds. Unknown detail URL shows a recoverable 404.
- Example review approval changes only local illustrative state. Preview and delivery views remain labeled examples.
- Mobile menu opens five links, navigates and closes. Visible header motion control no longer floats over page content.
- Scroll progress advances to 1 and reverses to 0; deterministic camera model is also unit tested.
- Initial reduced-motion setting creates no canvas and keeps content available. CSS removes intense motion; pause button reports reduced mode.
- Forced WebGL unavailability shows static atmosphere with services available. Forced context loss removes canvas/cleans up and keeps HTML content usable.
- Main browser run recorded zero runtime exceptions. Intentionally unavailable-WebGL page excluded from that clean-runtime assertion.

## Performance evidence and limits

Renderer is capped at 1.1M desktop / 650k phone pixels, with 650/220 star points, 150/65 fragments and 80/48 reused ribbon segments. CPU-side render submission averaged about 0.28ms in the automated desktop session. This is **not GPU frame time or a physical-device FPS claim**. Tab visibility suspends rendering; pause cancels graphics frames; scene cleanup disposes geometry/materials/renderer. Real phone/GPU and full assistive-technology audits remain release checks.

## Visual audit decisions

- `gradient` allowance: the brief explicitly requests a cosmic atmosphere and static fallback; the work scrim transitions the nebula into readable content.
- `eyebrow` allowance: the inspector mistakes the functional “Explore services” action above the giant wordmark for a kicker. Decorative heading kickers were removed.
- Remaining `size-count` warning: fluid hero/wordmark/section sizes and distinct UI/icon sizes produce 19 computed values; screenshots were reviewed for coherent hierarchy rather than flattening the functional UI.
- Remaining `no-footage` warning: no genuine client/process film was provided. The film direction is honestly labeled a still; unrelated stock video would misrepresent the work.
- Fonts use the bundled licensed Space Grotesk / DM Sans requested by the brief, not a stale direction file from earlier work.
- Self-critique from final renders: design 8/10, usability 8/10, creativity 7/10, content 7/10 (weighted 7.7). The nebula/monument and calm service hierarchy are coherent. Content is intentionally limited by two original concept images and missing real case studies/pricing/contact; this is the principal limit on distinctiveness and launch readiness.

## Remaining launch work

Real portfolio/media and approved copy/contact; finalized packages/prices/policies; secure quote/order/payment and customer workflow integrations; deployment/routing configuration; physical-device profiling and broader accessibility testing. These were not activated by this frontend task. Backend/chatbot/deployment remain paused.

## Local tooling notes

Sandboxed npm could not resolve the registry; authorized installation outside the sandbox succeeded with zero reported package vulnerabilities at install time. Sandboxed Chrome could not launch, and the sandbox preview listener was inaccessible to the host browser. The sandbox listener was stopped and a hidden host preview started; HTTP 200 and browser checks succeeded. The reusable launcher recognizes the running preview. Windows PowerShell requires `-UseBasicParsing`; it is included. On systems with script execution disabled, use `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-dofida-web-preview.ps1` (process scope only), or `npm run preview` from `apps/web`.
