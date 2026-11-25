# DOFIDA frontend

The Next.js public site and the original Vite preview share the React/TypeScript frontend, local assets and cosmic motion. The Vite commands below remain the comparison baseline.

## Next.js public site

From `apps/web`, use `npm run dev:next` for localhost development. Use `npm run build:next` and `npm run start:next` for the local production build.

- `/services` lists all six service areas and links to individual input and deliverable pages. The entries, format options and versioned standard scope templates are in `src/service-catalog.ts`.
- `/start` supports standard scope templates and custom deliverables. `/api/scope` validates selected deliverables, quantities, formats and display currency using the same calculator as the browser. The browser stores reviewed selections and builds the downloadable brief. Notes stay on the device.
- Standard scopes display pricing on request. Commercial pricing and purchase eligibility remain in the staff-managed NestJS package revisions. No web checkout or proposal submission is exposed by this feature.
- After building both Next.js and Vite, run `node scripts/check-next-public.mjs` for the local Chrome comparison, navigation, motion and catalog/scope checks. It uses the Design Taste Frontend CDP helper. Set `DOFIDA_CDP_MODULE` if the helper is installed at a different path.
- `/work` separates labeled concept examples from published case studies. `/insights` lists published articles. To connect local editorial content, set the server-only `DOFIDA_PUBLIC_API_URL` to the NestJS base ending in `/api/v1` and start the API, worker and Next.js. Editorial pages, the derivative proxy and the sitemap recheck publication on each request.
- An owner or manager with MFA records the provenance, permission evidence and alt text on `POST /staff/public-media`. The worker uses the checksum-bound clean preview to generate a separate JPEG. Create an editorial draft on `POST /staff/case-studies`, review it, then publish the exact reviewed revision through `PUT /staff/case-studies/:id`. Supply the same comparison reference, distinct approved assets, and explicit before/after sides for comparisons. Revoke an asset at `POST /staff/public-media/:id/revoke` or withdraw the case to remove its public projection.
- Apply SQL migration `011_portfolio_publication.sql` through the existing application migration runner in the designated environment before enabling the editorial API. The migration leaves the old `studio.case_studies` table outside the new publication workflow. Set the API's existing `PUBLIC_ORIGIN` to the site origin used in sitemap links.
- `/contact` shows the account-free inquiry form when the configured public API is reachable. Next.js forwards only the inquiry payload to NestJS. A successful receipt means the API saved it in `studio.enquiries`; this flow sends no email. The contact and legacy quote request endpoints share hashed email and source-IP rate limits. Traffic through the Next.js proxy shares its backend IP bucket until trusted client-IP handling is configured.
- Apply `012_submitted_brief_snapshots.sql` through the existing migration runner before using the updated authenticated brief flow. Submitting records the exact answers, template, original order item, any active scope revision and asset references. Later edits leave the recorded version intact.

## Run

From `apps/web`:

```powershell
npm ci
npm run dev
npm run build
npm run preview
npm test
```

Development: http://127.0.0.1:5173/ . Production preview: http://127.0.0.1:4173/ . From the workspace, `scripts/start-dofida-web-preview.ps1` starts/reuses a hidden local production preview after a build.

## Implemented

- Service-first navigation/catalog: listing images, A+ content, 2D/3D product films.
- Original cosmic pink FBM nebula, deterministic diagonal shooting star with ribbon/halo/fragments, layered stars and scroll-linked camera/light wave. Semantic content is independent of WebGL.
- GSAP ScrollTrigger is the single scroll-progress source. Native scrolling supports wheel, touch, keyboard and reversal without Lenis or scroll hijacking.
- Editable concept work, filters and direct `/work/:slug` detail URLs with gallery, related projects and preselected service CTA. Vite preview supports refresh; a future static host must rewrite unknown document URLs to `index.html`.
- Service scope selection, validated local text brief download, accessible native dialog and example project preview/review/approval/delivery controls.
- Mobile disclosure navigation, visible focus, reduced motion, global pause, visibility suspension, capped renderer resolution and context-loss fallback/cleanup.

## Replace content

Edit `src/data.ts`. `services` defines titles, descriptions and deliverables; `projects` defines slugs, service IDs, imagery, details and tags. Replace files in `public/assets`, keep meaningful alt text and remove concept labels only when approved real work is supplied. The A+ example uses a second art-directed crop of the original skincare study; the film concept is a still, not a finished video.

Business description is in `src/App.tsx`. Contact details are intentionally unconfigured. Do not add a guessed email, endpoint or social account. Fonts are locally bundled Space Grotesk and DM Sans; their OFL license files are in `public/assets`. Two original concept images are reused from the existing approved local preview; no Active Theory code, fonts, photography or proprietary engine are included.

## Customize the experience

- Brand colors, type, margins and responsive rules: `src/styles.css` CSS custom properties. Shader pigment vectors are independently set in `src/experience/shaders.ts`; edit them together with the CSS palette.
- Nebula noise octaves, warping, turbulence speed and gas/void contrast: `nebulaFragment` in `shaders.ts`. Desktop uses five octaves, phones three.
- Camera travel and deterministic scroll state: `sceneFrame()` in `src/domain.ts`. Path coordinates for ribbon/core are in `scene.ts`; keep `sparksVertex`'s matching path in `shaders.ts` synchronized.
- Opening star timing: `elapsed/5.6` in `scene.ts`. Automatic motion covers 28% of the path; scroll covers the rest. All content/navigation is available throughout.
- Content reveal and wordmark choreography: `src/motion.ts`.
- Rendering budgets: `resize()` in `scene.ts`, 1.1M desktop/650k phone pixels. Five scene draws plus fourteen low-resolution fluid passes; buffers reused. The Three.js renderer is lazy-loaded, absent from the initial reduced-motion path.

## Preview boundaries

This is a working frontend, not a live ordering system. Rates are deferred. No checkout/payment, quote submission, customer login, real tracking, private feedback persistence, production delivery, chatbot or deployment was activated. Brief information is never transmitted. Example review notes/approval are held only in React state and reset on leaving the page or changing deliverables.

## Verification

`npm run build` includes strict TypeScript checking. `npm test` exercises invalid scope data, draft validation, route parsing and deterministic reversible camera state. `scripts/check-browser.mjs` drives installed Chrome using the local taste skill CDP library; the latter path is workstation-specific. It checks the production preview, downloads, focus/dialog dismissal, filters, project refresh/404, mobile menu, reduced motion, reverse scrolling and context-loss/no-WebGL fallback. Evidence and visual audit notes are in `QA.md`.

Vite reports a >500kB warning for the lazy Three.js scene chunk (about 188kB gzip). It is documented, not suppressed. Physical-device GPU/FPS testing, real content, final prices/policies/contact and production integration remain launch work.


## Planned intro and shared fluid (current)

Master brief sections4–8 define the current intro. `src/experience/intro-model.ts` controls a single diagonal star with smooth acceleration/deceleration and natural fading; automatic flight covers76% of the path and scroll controls the remaining progression/light wave. `scene.ts` coordinates camera, core, ribbon and particle path; `shaders.ts` expands the luminous diagonal trail into a soft pink light sheet. `Intro.tsx` provides Replay intro. This uses one shared cosmic canvas; no modal, inert content, meteor shower or timed page gate. Skip to work remains a regular accessible anchor.

The prior meteor implementation is rejected history under `docs/history/rejected-meteor-react-intro-2026-11-05`. Do not reimport it. Current tests use `intro-model.test.ts`, not the old meteor timeline tests. Browser verification: `scripts/check-planned-intro.mjs`.

`flow.js` retains bounded112²desktop/64²phone velocity/pressure/dye simulation supporting the continuous pink gas. Main rendering uses14low-resolution fluid passes plus5scene draws; all resources disposed. Open sections transparent, scope/footer translucent, form/project control panels readable. Existing backend/chatbot/deployment pause unchanged.
