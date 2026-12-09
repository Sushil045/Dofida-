# Ecommerce website plan

Last updated: 2026-11-06 (Asia/Calcutta)

## Active roadmap summary

- 2026-12-08 overall acceptance is 59/87 (67.8%), previously 58/87 (66.7%). F14-03 and F20-03 passed locally with disposable PostgreSQL and synthetic Razorpay events or responses. The earlier 57/88 (64.8%) counted F06-03, a check for the reusable cross-project brand library the user did not select. The current count excludes F06-03 as documented in [architecture](docs/backend/architecture.md) and [the scope decision](docs/history/plan-2026-10-30.md). The external planning copy still shows the historical count.
- [x] F14-03 Refund/dispute overlap cannot reverse one allocation twice. Signed Razorpay dispute events hold affected funds without posting a second refund. Duplicate and stale events, a dispute before capture, and delivery hold and resume passed locally. Lost and closed disputes remain held for reconciliation. See [F14 evidence](docs/backend/f14-handoff.md).
- [x] F20-03 Refund review and role changes retain evidence and revoke affected access promptly. Independent refund review, audit reasons, immediate loss of access after revocation and one provider call under concurrent retries passed locally. Staff portal UI and hosted deployment are separate work. See [F20 evidence](docs/backend/f19-f22-handoff.md).
- Local evidence added for F11-03, F10-01/02, F15-03, F16-03, F17-03, the export portion of F08-01 and the local mail portions of F18-01 and F19-01. These steps remain open in full. No hosting target or independently managed recovery store is configured in this checkout. See the latest Quick resume entry in `progress.md` for the next local check and verification results.

- 2026-11-26 approved combined customer journey and interaction improvements. Execute [master prompt](docs/dofida-customer-journey-and-motion-master-prompt.md) in order.

- 2026-11-26 Better Auth selected for the Dofida portal authentication migration. First verify the provider in isolation, then connect it to the existing project identity and entitlement model. Production cutover requires tracking sign-in, recovery, staff MFA, session revocation and protected delivery parity.

- 2026-11-26 compact header menu uses direct page links. Desktop section dropdowns remain available.

- 2026-11-26 route motion scope expanded to same-origin page navigation across the site, including return to Home. Retain the initial pixel opening and reduced-motion behavior.

- 2026-11-26 portal review changes approved. Execute the [client portal master prompt](docs/dofida-client-portal-master-prompt.md) in order and verify the example journey.

- 2026-11-26 Start page visual refinement approved. Color the brief links and service categories, with selected, hover, keyboard and reduced-motion states.

- 2026-11-26 Start page review changes approved. Apply [Start a Project master prompts](docs/dofida-start-project-master-prompts.md) in order. Add service discovery, product context and clearer review. Keep existing pricing entry points and draft compatibility.

- 2026-11-26 execution authorized in master prompt order, with Git updates. Start with pricing and brief intake, then homepage and public navigation, then client portal and release verification. See the customer experience review and master prompt PDF.

- 2026-11-26 scope update: customer-facing interaction audit and documented proposals requested. See [customer experience review](docs/dofida-customer-experience-review.md). Implementation priorities await selection; acceptance baseline remains 57/88.

- **Separate project, Shattered Seas (2026-11-25):** User set a one-month goal for the Roblox game and a reusable production workflow for future Roblox titles. Proposed month-end target is a closed-test build. Week 1: ship movement and station prototype. Week 2: two-ship match loop. Week 3: mobile and no-voice playtests, then third-ship validation if ready. Week 4: stabilize the build and verify the reusable workflow in a clean place. This scope change applies to the Roblox project. Dofida acceptance baseline remains 57/88.

- **Start a Project hierarchy and deadline (approved):** Group deliverables by service. Custom quotes support multiple services; standard packages keep included deliverables and allow additional services. Optional preferred deadline goes into review and the downloaded draft. Scope ceiling is 50 deliverable lines.

- **Founder-led About page (approved):** Feature the designer as Founder of Dofida with her LinkedIn portrait/profile, three years of experience and international client work per user brief. Explain brief, review, payment and final download flow.

- **Footer policies:** Privacy, Terms, Refunds and Accessibility drafts implemented on existing routes with section navigation and contact links. F26 hosted legal, provider and accessibility review remains open.

- **Header dropdowns restored (approved):** Work, Services, About and Pricing labels link directly to their existing pages. Desktop hover and keyboard open the section dropdowns without adjacent symbols. Mobile uses a text-only sections control below the page link. Shared header covers Home and destination pages.

- **USD pricing update (approved):** Reduced all 24 public starting rates, both bundles and ongoing SEO by 40%. Custom scopes remain quote-based. No acceptance count change.

- **Homepage hero comparison (approved):** Center the Soft Form bottle and open at a 50/50 split with Without Dofida and With Dofida labels. Use paired studio concept renders, with premium Soft Form Oat + Vanilla Body Wash branding on the With Dofida side, and move the divider through deliberate mouse/touch interaction, keyboard controls, or the view buttons. Hover tracking is removed.

- **Local sign-in and Start a Project verification:** Migration 035 and the Next session route passed against disposable PostgreSQL and a signed Supabase fixture. Invalid ID/password rejected, correct project opened and sign-out removed access. Start scope review and invalid quantity verified via Next; package/custom review and brief download verified in browser. Hosted acceptance remains open.

- **Delivery preview (approved):** Released files use a responsive gallery with names, formats, and individual download actions. Example shows artwork thumbnails and authenticated files use file icons with existing secure tickets.

- **Client portal Payment tab (approved):** Replaces Files. Shows the outstanding balance and uses existing prepared-delivery-bound Cashfree sandbox checkout when eligible. Downloads appear in Payment after verified capture and release. Older Files links resolve to Payment. Signed-in provider and storage acceptance remains pending.

- **Project meeting requests (approved):** Request meeting replaces the client-facing Messages tab and opens a date, time and optional agenda form. Requests reach the existing project conversation for studio confirmation. Example verified locally; signed-in acceptance pending.

- **Project overview and markup (approved):** Flat layout with a bold title, side-by-side progress and artwork on desktop, stacked on mobile. Example has artwork thumbnails, completion counts and multiple numbered notes or general feedback. Signed-in view shows milestone progress, deliverable counts and point annotations via the existing feedback service. Private overview thumbnails and signed-in testing remain open.

- **Example portal (approved):** Link below tracking sign-in opens the standalone synthetic workspace at /live/example. Actual project tabs stay behind sign-in.

- **Client portal entry (approved):** Center the Tracking ID and account password form in a cream frame with responsive inner padding and side margins on /live. Keep Overview, Review, Messages and Files behind sign-in. Add visible password toggle, a focus-reactive plum mark and restrained button motion. Tracking alias uses the existing buyer account session and access rules. Migration 035 and hosted sign-in verification pending.

- **Client portal customer refinements (approved):** Overview names the review version or latest studio update. Review adds secure image browsing, zoom and exact-version approval. Files shows authorized outstanding balance and released archives when present. Review and delivery deep links implemented, with same-tab email sign-in restoration. Remaining: authenticated acceptance, checkout, review-ready email generation, and artwork comparison when original files can be explicitly paired. No overall acceptance change.

- **Client portal layout approved (2026-11-22):** Mobile-first project overview, review, messages and files. Shared navigation and interactive local example implemented at /live. Signed-in workspace uses existing project, review, message and secure delivery endpoints. Full artwork review, payment handoff, grouped delivery and authenticated browser verification remain open. No acceptance count change.

- **Start package picker:** Seven quote-based scopes grouped under all six service categories. The Prepare project brief action validates the selected options and opens the generated scope. Existing package versions and links are retained. The butterfly assistant is waiting for the user’s visual reference.

- **Services category dropdowns:** The Services directory uses six single-open accordion rows with category counts, clear active states, grouped service actions and direct links that open the target category. No acceptance count change.

- **Unified Work portfolio:** All 31 added the designer projects now sit alongside existing projects in the relevant Work collections. Ten have cover previews and 21 use compact cards linking to Behance. Four likely overlaps were excluded. Full case-study asset import and launch clearance remain open.

- **USD starting prices approved for the local pricing page:** 24 service rates across six categories, two listing bundles and ongoing SEO. Scope limits and separate charges are displayed. Standard-project estimates and direct costs stay off the page. Checkout and hosted configuration are separate. No denominator change.

- **Pricing page:** The Blueprint pricing page now uses a side-by-side comparison hierarchy inspired by Linear. It keeps Dofida’s cream and plum, shows the existing catalog scopes, opens preselected briefs and explains quote, deposit and balance. Actual prices remain deferred. Browser verified the four actions, keyboard comparison and 390/768/1440 layouts. See apps/web/app/blueprint/pricing.

- **Backend status:** F14-03, F16-02 and F20-03 verified locally. F12–F27 has 30/48 verified. Next local implementation is F15-03 terminal fallback and eligible PayPal routing. Signed-in provider sandbox delivery and independent recovery proof require staging and independent storage.

- **Concise UI refinement:** User requested less copy and clearer buttons across the reference-led frontend. Seven primary pages refined; commercial terms and prices remain deferred. No acceptance count change.

- **Reference-led frontend refinement:** Existing editorial design retained. Refined Home, Work, Services, About, Pricing, Start and Live. Commercial decisions deferred by user. Local mobile intake verified; signed-in portal and production performance still open.

- **F27 local monitoring and recovery verified:** Owner-only queue health, worker recovery hold and a disposable database/file restore drill passed. F27-01/02/03 remain open for hosted objectives, independent release backup and provider reconciliation/budget validation. See docs/backend/f27-handoff.md.

- **F26 local hardening verified:** HTTPS upstream, baseline CSP, scoped privacy receipts and patched dependency audits. All three launch acceptance checks remain open. See docs/backend/f26-handoff.md for hosted, backup and reviewer evidence.

- **F23–F25 local acceptance:** F23-01/03, F24-01/02/03 and F25-03 verified within the implemented local scope. Lazy viewer, broader reporting, field/INP, accessibility, and regional load measurements remain open. See docs/backend/f23-f25-handoff.md.

- **F19–F22 partial local acceptance:** F20-01/02/03, F21-02/03 and F22-01/02 verified within documented local scope. PostgreSQL worker lanes and activity recovery passed focused checks. Redis/WebSockets, recurring mandates and real model validation remain open. See docs/backend/f19-f22-handoff.md.

- **F16/F17/F18 partial local acceptance:** F16-01/02, F17-01/02 and F18-02/03 verified locally. F16 final payment now unlocks the prepared package locally. Provider staging, recovery proof and managed-storage timing remain open. F17 signed-in rendering and F18 provider suppression/event coverage remain open. See docs/backend/f16-f18-handoff.md.

- **F10 private media:** F10-03 verified in the local backend. F10-01 and F10-02 require managed storage and scanner/converter evidence. Managed upload admission uses the currently supported 100 MiB scanner limit. Files above that limit require a dedicated verified ingest path. S3 writes and GETs verify immutable versions and legacy preview rows are read only after their recorded checksum matches.

- **F15 partial local acceptance:** Cashfree sandbox checkout, signed captures and staff reconciliation verified with simulated providers. F15-01/02 verified for implemented paths. F15-03 also passed local domestic PayPal rejection, uncertain-charge reconciliation and verified terminal Cashfree-to-Razorpay fallback. Eligible international PayPal remains open. See docs/backend/f15-handoff.md.

- **F14 local acceptance:** F14-01 through F14-03 verified through the staged payment schedule, per-capture settlement facts, and a funding hold for concurrent signed dispute and refund events. Details in docs/backend/f14-handoff.md. Official invoice policy and hosted work remain separately gated.

- **F13 accepted locally:** Three quote acceptance checks verified. Migration 019 records immutable commercial evidence. Disposable tests confirm conflict handling, duplicate suppression and additive change orders. Overall 34/88. See docs/backend/f13-handoff.md. Next: F14 when selected.

- **F12 backend accepted locally:** F12-01/02/03 verified in disposable PostgreSQL. Migration 018, exact-version approval evidence, append-only revocation and stale-delivery protection implemented. See docs/backend/f12-handoff.md. Overall 31/88. F10/F11/F13 and hosted verification remain tracked independently. No F13 execution authorization.

- **SEO implementation:** User authorized metadata, sitemap and crawlability improvements with design and domain model preserved. Use current public URLs and keep Blueprint previews excluded. Public route cutover and production indexing verification remain separate.

- **Frontend master prompt:** Shared shell, customer-decision pages and local intake/portal presentation implemented. Supporting routes use the shared shell. Exact-width preview checks and the mobile scope workflow passed. Full acceptance remains open pending normal-motion and comparison interaction checks, configured customer sign-in/enquiries and published article verification. Original root and experimental Orbit remain available. Hosted configuration remains paused.

- **Architecture review:** Security, database, worker and performance assessment requested and completed at source level. Proposed first fixes are HTTPS enforcement for public enquiries and trusted per-client throttling through the web proxy. Staging isolation, capacity and restore verification remain open. No new implementation acceptance steps or provider activation authorized.

- **Pricing → Start → Live experience:** Dedicated Start and Live pages use the current Dofida design. Pricing opens a preselected brief with a live deliverable count. Live surfaces the next project action and links to milestones, reviews and delivery. Next: mobile and authenticated portal checks.

- **About redesign:** Preview at http://127.0.0.1:3029/blueprint/about. Customer-first positioning, existing studio concept, three-step collaboration overview and direct project intake link. Next: user review.

- **Blueprint navigation wave:** Main sections share the lateral wave and enter Start or Portal with Demo 3. Navigation from Start or Portal to any main section or to each other uses Demo 2. The pixel opening is reserved for site entry.

- **Deferred butterfly assistant:** Design and phased integration plan at `docs/superpowers/plans/2026-11-20-dofida-butterfly-assistant.md`. The user deferred implementation on 21 November. Resume when requested. No acceptance-step denominator change.

- **Static wordmark and pixel opening:** Home uses the two-second upward pixel sweep on initial entry. Work → Home uses the earlier layered SVG wave. Prior opening styles are available via preview URLs.

- **Home ↔ Work Demo 4 transition:** The user selected Codrops Shape Overlays Demo 4. Three staggered SVG waves reveal the destination over 516 ms. Both directions verified in browser. Next: review timing and reduced motion.

- **Transition abort:** Blueprint routes share the navigation opt-in. Browser navigation across Services, Work and Home verified without the reported overlay. Visual motion review remains open.

- **Home ↔ Work transition:** Local prototype at http://127.0.0.1:3029/blueprint. The directional page reveal is implemented and both links were checked. Next: visually review the motion and reduced-motion behavior.

- **Featured Work reveal:** Current preview http://127.0.0.1:3025/blueprint#selected-work. Review the three-band artwork transition before adapting the menu.

- **Cleaner homepage, Work and Services typography:** Current preview http://127.0.0.1:3024/blueprint. Small artwork labels trimmed and category details appear when opened. Next: visual review.

- **Services directory:** Current preview http://127.0.0.1:3022/blueprint/services. Six expandable categories; product artwork belongs on Work. Next: visual review.

- **Services preview:** Redirect-free catalogue browsing with archive examples at http://127.0.0.1:3021/blueprint/services. Next: design review and linked-page rollout.

- **Work return navigation:** Current preview http://127.0.0.1:3019/blueprint/work. Back to home leads directly to /blueprint; details also link to All work. Next linked page: Services.

- **Archive-led Work page implemented:** http://127.0.0.1:3018/blueprint/work has Fortune plus nine archive project sets organized into three collections. Local preview only; public asset clearance and mobile visual review open. Next page: Services.

- **Work browsing:** Current preview http://127.0.0.1:3017/blueprint/work displays all concept studies with direct project jump links. Next: review Work and build Services.

- **Linked-page rollout:** Start with Work, now implemented at http://127.0.0.1:3016/blueprint/work, followed by Services, About, Pricing, Start a project and Client portal UX review. Keep provider/account operations paused. Next: Services and remaining mobile QA on Work.

- **Homepage showcases:** Review http://127.0.0.1:3015/blueprint. Featured Work and deliverable/delivery examples are interactive. Matching case-study artwork transition added with native fallback. Next: mobile and transition visual QA.

- **Homepage type system:** Whole-homepage typography revision on http://127.0.0.1:3014/blueprint. Desktop verified; mobile visual review remains open.

- **Hero text motion:** Approved italic-line-only settle implemented at http://127.0.0.1:3013/blueprint. Next: visual review. No acceptance count change.

- **Hero comparison updated:** Preview http://127.0.0.1:3012/blueprint. Before/after divider follows the mouse horizontally. Next: review the interaction.

- **Client portal navigation:** Button styling updated in homepage preview at http://127.0.0.1:3010/blueprint. Scope is the header link to /live. Next: design review and mobile verification.

- **Homepage navigation:** Preview http://127.0.0.1:3008/blueprint adds desktop link highlights and a mobile menu inspired by the reference reviews. Next: mobile verification and design review.

- **Editorial homepage preview:** Review http://127.0.0.1:3007/blueprint. New type, project buttons, product stage and service selector are implemented locally. FR01 parity remains open.

- **FR01 homepage preview implemented:** Research-led product-layer homepage available at http://127.0.0.1:3005/blueprint. Next: user review and full replacement parity. This verifies the homepage slice; FR01 acceptance remains open.

- **Research-led frontend direction:** Draft product-image-in-layers concept and video research in docs/superpowers/plans/2026-11-20-dofida-frontend-research.md. Public journeys and backend dependencies mapped. Awaiting hero asset and direction approval. Planning only.

- **Header planning:** The homepage opening is open for a new direction.

- **Tailwind approved (2026-11-20):** New frontend will use Tailwind CSS v4 for shared styles and CSS Modules where custom styling benefits from them. See the detailed frontend plan. Next: homepage direction and asset approval. Planning only.

- **Frontend planning reset (2026-11-20):** Plan the experience from audience, content and visitor needs, setting aside the existing design for this exercise. Proposed scope and acceptance sequence in docs/superpowers/plans/2026-11-20-dofida-frontend-plan.md. Decisions pending; no implementation authorized or acceptance denominator change.

- **FR01 scope update (2026-11-20):** User paused the planet on the public preview homepage. Plan the text-led hero and keep the orbit scene as a standalone preview. No acceptance denominator change.

- **Dofida current phase:** FR01 local frontend rebuild and preview review. Canonical detail: C:/Users/Sushil/Documents/ChatGPT/dofida/plan.md (FR01). Overall 31.8% (28/88 verified); FR01 0/3. Next: desktop/mobile browser review and route/workflow parity. Backend, providers and deployment remain paused.

- **ODT references added (2026-11-14):** User provided Documents/3210480_VISCOM_TYPE.odt and two images. Delivered outputs/poster-analysis/3210480_VISCOM_TYPE_with_references.odt. Appended References heading and two embedded images side by side with Zitti e buoni/Loud Kids captions below existing research on page2. Original ODT untouched; original paragraph texts verified identical prefix;2 embedded images and manifest entries validated. Word background read-only PDF export rendered2 A4 pages; both initial pages and final modified page visually inspected, clean layout. Preview private:work/poster-analysis/odt-references-preview.pdf; script append_odt_references.py. Session100%(1/1 append/verify); overall app unchanged28/88(31.8%). Remaining user review; no blockers, next requested refinement. ODT unsupported by artifact-operation marker; no DOCX generated.

- **PSD fonts identified (2026-11-14):** User supplied C:/Users/Sushil/Downloads/MUSIC POSTER  (1).psd and requested exact fonts. Read-only extraction of TySh EngineData confirms primary font per text layer: ELECTRIC SIN=28DaysLater; ELECTRIFYING SPECTACLE=EvilEmpire; MUSIC=Papirology-Regular;15/€24/THE SOUND HOUSE=AmericanCaptain;labels/location/time=ArialNarrow;ON TH=ArialNarrow-Bold;booking footer=Calibri-Bold. Earlier Keania/RoadRage visual candidates discarded. Additional MANESKIN layers store ShlopShloppy-Regular; visibility not established, not treated as final-poster font. Evidence/script:work/poster-analysis/psd-font-evidence.json and read_psd_fonts.py. PSD unchanged. Session100%(1/1 identify source fonts); overall app unchanged28/88(31.8%). Existing PDFs/PPT still contain earlier unconfirmed-font wording and old RUSH reference; updating artifacts not part of this identification request. Next requested revision; no blockers.

- **Cover spelling corrected (2026-11-14):** User clarified ELECTRIC SIN. Corrected cover title and its note in outputs/poster-analysis/3210480_viscom_type_corrected_cover.pptx. Verified slide XML parses, correct title present, old spelling absent,8 slides retained. Session100%(1/1 correction); overall app unchanged28/88(31.8%). Remaining user review; no blockers; next requested refinement.

- **Cover slide completed (2026-11-14):** User requested opening cover spelled Electric Sain. Delivered outputs/poster-analysis/3210480_viscom_type_with_cover.pptx:8 slides (new cover, prior6 analysis, Thank you), matching red/black poster theme, ID-only. Cover uses requested ELECTRIC SAIN; original poster/analysis retains Electric Sin. Cover render inspected;8-slide/layout/font/package/import checks passed after correcting duplicate insertion in build; unchanged candidate copied following Windows hard-link EPERM. Build:work/poster-analysis/build-cover.mjs. Session100%(1/1 add/verify cover); overall app unchanged28/88(31.8%). Remaining user review; next requested refinement; no blockers; application work paused.

- **Sectioned documentation (2026-11-14):** User requests clear Goal, Design choices and Sources sections. Delivered outputs/poster-analysis/3210480_viscom_type_doc_sectioned.pdf with six headings: Goal and concept; Design choices typography; Design choices colour/imagery; Design choices layout/information; Sources/research; Evaluation. Main body unchanged exactly500 words excluding headings;2 A4 pages with illustrated references/links. Reopened/size/name/word checks passed and both renders inspected. Source build work/poster-analysis/build_doc.py. Session100%(1/1 section and verify PDF); overall app unchanged28/88(31.8%). Remaining user review; next requested refinement, no blockers. Original poster unchanged, application work paused.

- **500-word documentation completed (2026-11-14):** User requested missing assignment document. Delivered outputs/poster-analysis/3210480_viscom_type_doc.pdf: two A4 pages, exactly500 whitespace-counted body words on page1, poster and two attributed Måneskin reference images with clickable sources on page2. ID-only, no personal name. Covers goals/genre, typography, colour/imagery, composition/info, research and evaluation; honestly notes unchanged-poster eye/critic-quote compliance gaps. Original poster unchanged. Verified PDF reopened,2 pages, A4 dimensions, name scan clear, both rendered pages visually inspected, no clipping. Sources retained from prior verified venue/promoter research. Build/text: work/poster-analysis/build_doc.py and documentation.txt. Session100%(2/2 create; verify/deliver); overall application unchanged28/88(31.8%). Remaining assignment poster PDF/template packaging/Moodle outside current document request; next user review, no blockers, paused application work unchanged.

- **Poster detailed revision completed (2026-11-13):** User supplied assignment brief and explicitly chose keep poster/update presentation only. Delivered outputs/poster-analysis/3210480_viscom_type_analysis.pptx: six detailed analysis slides + Thank you, poster theme, ID3210480 only. Covers typography/letter construction/spacing, colour, eye/geometric forms/effects, complete event text, design principles and assessment. Published Loud Kids and RUSH reference images compared with source URLs in notes. Rock selected for analysis; exact font identity unconfirmed. Brief gaps explicitly identified: pictorial eye, missing attributed critic quote, unclear act role/year. No redesign, submission PDFs, template replacement, ZIP or Moodle upload authorized/completed. Original artwork unchanged; presentation uses anonymous reference copy. Verified all seven final renders (closing unchanged), 7 slides/7 notes, reference/brief content and no personal-name text. Package/layout/font/import validation passed before Windows hard-link EPERM; identical candidate copied to final path. Build/content/reference files: work/poster-analysis/build-detailed.mjs, detailed-content.json, detailed-render/. Session100% (3/3 research, revise for brief, verify/deliver); overall application unchanged28/88(31.8%), no implementation denominator change. Remaining user review; next requested refinement, no blockers, unrelated paused work unchanged.

- **Poster assignment completed (2026-11-13):** Delivered outputs/poster-analysis/Poster-Analysis-3210480-Final.pptx. User expanded six analysis slides with seventh Thank you slide and requested poster background theme. Red/black source background with subdued glows, anonymous poster crops, ID 3210480 only and detailed speaker notes. All seven renders inspected; slide 5 title shortened after visual clipping. Package has 7 slides/7 notes; personal-name scan clear. Artifact package/layout/font/import checks reached final publication, but Windows hard-link EPERM required unchanged candidate copy. Session 100% (3/3: create, revise theme/closing, verify/deliver). Overall app unchanged 28/88 (31.8%); unrelated paused work remains paused. No blockers, remaining user review, next requested refinement. Source/build/renders: work/poster-analysis/. Genre is an interpretation; event details transcribed, not externally verified.

- **Wood composition revision (2026-11-13):** User requests distinct composition while matching listing series. Authorized product-left/person-right layout with vertical features, matching ivory/amber/type. Delivered outputs/amazon-om/wood-human-alternate.png via built-in image generation; prompt saved alongside. Visually verified new product-left/person-right composition, vertical feature list, readable text, complete product outline and coordinated palette/type. PNG signature/dimensions verified. Session 100% (1/1 revised image generated, checked and saved). Remaining user review; next requested refinement; no blockers; application baseline unchanged 28/88 (31.8%).

- **Human artwork revision (2026-11-13):** User requests humans added to current wood/Om portraits. Produce two lifestyle replacements, retaining truthful brief feature text; omit unverified macro wood texture. Completed two matching human lifestyle images, wood-human-matched.png and om-meaning-human-matched.png in outputs/amazon-om/. User clarified consistency with original lifestyle listing: matched ivory footer, left serif headline, cream clothing and amber palette; wood version revised once to align. Visual QA readable copy, framing and anatomy; PNG headers/dimensions verified. Generated likeness and illustrative scale remain limitations. Session 100% (2/2 revised images verified/saved). Remaining user review; next requested refinements, no blockers; app baseline unchanged 28/88 (31.8%).

- **Amazon two-image extension (2026-11-13):** Authorized wood-detail image and Om religious-significance image. Wood species/grade unconfirmed: no durability/specification claims. Both generated with built-in image tool, visually checked for copy/framing, saved as outputs/amazon-om/wood-detail.png and om-significance.png; PNG headers/dimensions verified. Detail surfaces are AI reconstructions, not verified macro photographs. Religious copy researched against Hinduism.co.uk Om explanation. Session 100% (2/2 images created and checked); remaining user review, no blockers, next requested refinements; application baseline unchanged 28/88 (31.8%).

- **Artwork scope update (2026-11-13):** User requests another refined Amazon image including a human. Delivered standalone lifestyle v2 with adult person secondary to product and concise feature footer: `outputs/amazon-om/om-wall-decor-lifestyle-v2.png`. Visually checked; awaits user review. No application acceptance denominator change.

- **Standalone Amazon artwork (2026-11-13):** Create one professional secondary listing feature image from user photo of illuminated Om wall decor; emphasize warm light, Om motif and decorative cutouts. Exclude unconfirmed technical claims. Generated, visually checked and saved in `outputs/amazon-om/`; full prompt retained. Next: user review. No implementation acceptance-step changes; frontend/backend authorization remains unchanged.

- **Frontend rebuild directive (updated2026-11-13):** /blueprint port3001 PID359620. Public Delivery menu removed; Client portal (/live) now contains directory Delivery guidance/per-project release information. Public delivery references enter portal. Final build,9/9 earlier frontend tests and public navigation checks passed; authenticated UI browser verification unavailable because preview sign-in unconfigured. Canonical C:/Users/Sushil/Documents/ChatGPT/dofida/plan.md(FR01) and progress.md. Next review; original public / retained. Session3/3(100%); overall28/88(31.8%); full replacement unfinished. Backend/providers/deployment/artwork unchanged.

- **Updated:** 2026-11-12. Current frontend milestone is complete for local review; standalone logo image edit requested, without application integration.
- **Logo request (refined 2026-11-12):** preserve supplied monogram/star identity and sculpted relief; white backdrop, detailed cosmic-pink material with complementary highlights. Must feel derived from a shooting star and represent the universe through directional comet flow and cosmic material depth. Standalone deliverable; does not change implementation acceptance denominator or paused-work authorization.
- **Logo palette scope change (2026-11-12):** user now permits any colors to improve harmony and finish; pink is no longer mandatory as the dominant metal. Current art direction: indigo titanium structure, pearl-silver star and controlled magenta/violet energy. White backdrop and cosmic identity remain required. Application acceptance denominator unchanged.
- **Logo refinement authorization (2026-11-12):** refine artwork for clear directional flight, restrained nebula detail, coherent material contrast and stronger silhouette. Blender recreation was requested then paused; current pass is image artwork, with no Blender mutations or application integration. Subjective quality target does not establish production identity acceptance.
- **Current wordmark scope (2026-11-12):** user selected `Dofida`, then rejected metallic treatment and requested simple premium branding with a strong font style, using Nike/Puma as simplicity references. Create original flat typography-led wordmark on white, with custom readable letterforms and restrained shooting-star reference. No metal, 3D, bevels, cosmic textures or decorative glow. Prior metallic wordmark is discarded for this direction; retained only as historical artifact. Blender and animation remain paused. No application acceptance denominator change.
- **Font proposal (2026-11-12):** Sora SemiBold actual-font specimen provided for review. This is a recommendation, not confirmed brand-font adoption; preview/assets only, no website changes.
- **Spacing refinement (2026-11-12):** user requested letters a little closer. Sora specimen now has -0.03em tracking with optical f-i separation; `outputs/brand/dofida-sora-semibold-tight.png`. Font/style unchanged, preview only.
- **Product:** Dofida ecommerce creative services, with service/package/custom-scope journeys, supporting concept work and a local example review/delivery workspace. Final prices and real business content remain outstanding.
- **Implementation:** React/TypeScript/Vite in `apps/web`; one shared cosmic-pink Three.js scene with a diagonal shooting star, camera response and scroll-expanded pink wave into usable service content. Native scrolling, navigation, pause/replay/skip and reduced/fallback behavior remain.
- **Authorization:** frontend local review only. Backend/chatbot/integrations/deployment remain paused. No live commerce/customer delivery is activated.
- **Next action:** apply only the next authorized frontend request. Relevant detail: `apps/web/QA.md` and `docs/superpowers/plans/2026-11-05-dofida-services-react.md`. Preview target `http://127.0.0.1:4173/?v=planned-star-3`; check availability only when needed.
- **Last evidence:** 2026-11-05 application build/typecheck, 6/6 focused tests and recorded browser/review checks passed. Do not repeat discovery or full tests solely to reload context.
- **Continuity:** run `scripts/resume.ps1` for compact context; checkpoint before/after substantial work and record the exact next action and any unfinished command. This changes continuity only, not product scope or pauses.
- **Blockers:** real content/contact/pricing and live providers remain unconfigured; examples do not authorize them.
- **Feature guide:** `outputs/Dofida-Step-by-Step-Build-Guide.pdf` and `outputs/Dofida-Feature-Prompts-and-References.zip` now retain the full earlier blueprint scope in F01-F28 with 29 prompts. Selected Next.js/NestJS/Prisma/Supabase and Cashfree-first target choices remain in the guide; F01 must reconcile them with the existing Vite/SQL implementation through reuse, not a blind rewrite. Documentation delivery does not resume paused work.
- **Progress reporting:** every session ends with session and overall completion percentages using the measurement policy below. Overall baseline needs reconciliation of stale checkboxes against existing evidence; raw historical checkbox counts are not a reliable project percentage.

## Completion measurement policy

Schedule proposal from 6 November 2026: user questioned the full-team timeline and asked whether delivery can happen in days. Distinguish an aggressive first usable MVP target of 5-10 active working days from the complete production scope. Start with the existing public frontend, basic authenticated project/review/file workflows and sandbox payment-to-download validation; defer advanced capabilities to later increments without deleting them from the roadmap. This is an unapproved scope/schedule proposal, not a measured deadline or authorization to resume paused backend/integration/deployment work. Live readiness depends on actual access/payment/file-security tests, real content and provider activation. Credit interruptions and approval delays affect calendar time.

Planning note from 6 November 2026: model and delivery advice is a proposal, not a scope/authorization change. Suggested regular implementation model is GPT-6.1 Sol; reserve GPT-6 Astra for demanding design/security/debugging checks. Initial team estimate for full core scope is 12-16 working weeks plus 4-8 for advanced capabilities, assuming two experienced full-stack engineers and supporting QA/design/operations. Existing frontend polish may take 1-2 working weeks with content ready. Estimates exclude credit-refill downtime and depend on provider approvals, actual team capacity and scope reconciliation. No model configuration changed.

Confirmed 6 November 2026: show how much work is done at the end of every session, including percentages.

- Session percentage = completed agreed session tasks / all agreed session tasks x 100.
- Overall percentage = distinct verified-complete current implementation acceptance steps / all distinct current implementation acceptance steps x 100. Always show the counts and label this as roadmap acceptance completion, not elapsed effort or launch readiness.
- Partial, blocked, paused and unverified steps remain unfinished. Exclude rejected, duplicate and historical scope. Update affected steps and the denominator when requirements change, and explain scope-driven decreases.
- The reconciled baseline uses the 88 unique F01–F28 and FR01 checks in the linked Dofida implementation plan. The old implementation-phase boxes below remain historical.
- Use existing linked handoff/QA evidence where applicable; do not revive paused implementation or repeat all tests just to initialize reporting.
- Save each report in `progress.md`: session scope and percentage, overall percentage/counts or explicit unbaselined status, completed work, checks, remaining work/blockers and next action.

## Requirement change from 6 November 2026

User requested a PDF organized one feature per section, with a master prompt for each feature, to support incremental development; then explicitly requested retaining all earlier excellent choices and features. Completed: 35-page F01-F28 guide with prerequisites, build steps, acceptance checks, one project master prompt and 28 individual feature prompts. Coverage maps all 28 original blueprint sections; the archive includes the full earlier specification and engineering bundle. Earlier selected target architecture remains explicit, while current Vite/SQL work must be audited and reused where useful. No migration or paused feature implementation is authorized by document generation alone. Guide verification evidence is recorded in progress.md; the full implementation roadmap remains active and incomplete.

Additional confirmed requirement: show completion at every session end, with percentages. Added the measurement policy above and persistent handoff instructions. No product feature or paused-work authorization changed.

Confirmed: minimize rework after usage interruptions through compact on-disk checkpoints and a read-only resume helper. Checkpoint before/after long operations; track in-flight work and preserve applicable verification evidence. Implemented and verified on 2026-11-06: helper prints both entry sections in 26 lines and excludes historical requirements. No automatic credit monitoring, background resumption or paused-feature authorization is implied.

## Historical roadmap summary and requirement changes from 5 November 2026

- **Latest confirmed intro (2026-11-05):** follow master brief sections4–8: cosmic DOFIDA hero, **one diagonal shooting star**, white-pink core/halo/long luminous trail/pink-magenta fragments, eased time-based flight, camera response, scroll-expanded pink wave into calm content. Wordmark/nav/skip always available. Old meteor shower rejected; do not restore. Shared fluid/pink beyond hero retained.


- **Business:** DOFIDA is an ecommerce graphic design services website. Listing images, A+ content and 2D/3D product films lead; supporting portfolio demonstrates possibilities. Direct standard-package purchase and custom quotes remain product requirements; final prices deferred.
- **Current milestone (2026-11-05):** new independent React/TypeScript/Vite frontend implemented in `apps/web`. Cosmic pink nebula/star/comet scroll journey, Services-first catalog/navigation, scope builder/local brief download, filtered original concept studies/direct detail routes, example review/approval/delivery, about/FAQ/contact and responsive/reduced/fallback behavior.
- **Authorization:** user said “now make the website according to plan.” Frontend implementation completed for local review. Backend/chatbot/integrations/deployment remain paused. No live checkout, submission, customer tracking or delivery was activated.
- **Preview:** `http://127.0.0.1:4173/`, hidden host Vite production preview running. Launcher `scripts/start-dofida-web-preview.ps1`; instructions in `apps/web/README.md`. Old static `samples/dofida-home` and8770 preview preserved as prior baseline, not the current frontend.
- **Architecture:** isolated frontend package/lockfile/dependencies; existing root NestJS API/worker untouched. One lazy Three.js main canvas, five scene draws +14low-resolution fluid passes, bounded renderer pixels; planned intro shares that one main canvas; GSAP ScrollTrigger is the single scene-progress source, native scrolling retained.
- **Verified:** current build/typecheck and6/6 domain/planned-intro tests pass; planned browser check covers automatic single star, shared canvas, scroll wave, replay, pause/unavailable states and portrait layout. Previous base-layout inspector0fail2warn1440/768/390 remains historical layout evidence. Browser focus/download/dialog/filter/detail refresh404/mobile/reduced/no-WebGL/context-loss/reverse checks passed; zero runtime exceptions in normal flow. Independent review's two findings fixed/delta verified. Details and performance limits: `apps/web/QA.md`.
- **Next action:** user review planned single-star intro at `http://127.0.0.1:4173/?v=planned-star-3`. Future changes should target `apps/web`, preserve service-led hierarchy and honest sample boundaries. Missing real work/contact/prices and production integrations require further work; no launch-complete claim.
- **Content:** original skincare/shoe concept images reused and clearly labeled; A+ example is an authored crop, film concept is a still. No invented client/results/email/prices. Replace editable `src/data.ts` and approved assets when supplied.
- **Design:** new master brief authorizes cosmic pink for new frontend, superseding purple-only restriction there. Prior preview remains intact. 60% usability /40% animation guides service clarity, immediate navigation, calm lower content and accessible controls.
- **Backend:** partial paused checkpoint remains in `docs/backend/handoff.md`; no new backend tests claimed.
- **Continuity:** prior summary archived in `docs/history/roadmap-summary-pre-services-2026-11-05.md`. Older dated records below are history, not current next steps.

Requirement-change history,2026-11-05: user explicitly rejects reuse of previous animation “in the intro” and says refer to planning. Master brief sections4–8 are authoritative. Replace old meteor overlay with one diagonal shooting star and scroll-coordinated light wave in shared nebula hero. No meteor-shower requirement remains active.

Requirement-change history,2026-11-05: user corrects missing discussed intro/fluid in React migration and explicitly says black backgrounds hide cosmic pink. Historical mistaken interpretation (subsequently rejected): old meteor intro was restored in4173; shared interactive shader must remain visible beyond hero. Backend/chatbot/deployment pause unchanged.

Requirement-change history, 2026-11-05: user explicitly instructs implementation according to plan. Built service-led frontend in independent apps/web, preserving prior sample and paused backend. React/Vite/TypeScript + Three.js/GSAP selected; no unnecessary R3F/Lenis/Zustand dependencies. New pink visual scope applies to new app. All frontend tasks verified for local review; live-commerce and launch remain outstanding.

Requirement-change history, 2026-11-05: user supplies DOFIDA master development brief (cosmic pink nebula, shooting star, cinematic scroll, React/Vite/TypeScript, portfolio/detail pages/accessibility), then clarifies: "this is an an ecommerce graaphics design service webiste". Confirmed business purpose remains ecommerce graphic design services. Present services, packages and custom quote/start-project actions as the primary journey; use portfolio as supporting proof. Existing service knowledge, package/custom quote requirements and frontend controls remain applicable. Framework migration and revised visual design are pending reconciliation; no backend/chatbot/deployment authorization inferred.

Requirement-change history,2026-11-05: user requests animation from https://youtu.be/vsiMkM2UG3k directed from above and a less simple transition. New meteor-depth/dive/wake replaces single-star-only field and expanding aperture. Pink universe, existing homepage and controls retained; frontend intro only.

Requirement-change history,2026-11-05: new animation is a falling star from above in cosmic pink universe transitioning into website, informed by reference websites. Supersedes D sculpture/texture, click hold, fragment fracture and unfinished cosmic-streams-20. Automatic bounded sequence with immediate Skip/replay and unchanged homepage. Frontend intro resumed; chatbot/backend/deployment not resumed.

Requirement-change history,2026-11-04: new supplied cosmic-swirl image guides particles: flowing violet/pink/lilac streams, fine luminous trails and brighter knots. Supersedes dominant faceted fragment treatment; textured fragments become quiet secondary detail. Actual D texture, 4.6s transition and original homepage preserved; image used as visual reference, not shipped watermarked stock bitmap.

Requirement-change history,2026-11-04: user requests detailed texture-first appearance rather than generic material sheen, more authored particle colours and transition detail. Supplied texture remains authoritative. Preserve image pattern/grain/veins, use controlled pink/violet/cyan fragment grades and texture-driven peel; refine chromatic fluid aperture and camera/flow continuity. Supersedes glossy physical shading, not3D shape.4.6s timing/readability/Skip/fallback remain. Implemented and verified locally:15/15 tests, live texture/fracture/colour/late reveal, current module/texture/shader failure paths and1440/390 captures. Backend/deployment paused.

Requirement-change history,2026-11-04: user rejected dusty-looking foreground particles and simple/unsmooth transition. Replace round additive point sprites with actual reflective faceted fragments; add curved swarm travel, gentle camera dolly and expanding nebula aperture to homepage over4.6s. Preserve supplied texture, readable original page, Skip/reduced/fallback. Supersedes foreground dust and flat3.2s fade. Implemented/verified locally:14/14 tests, actual portal/facets and cleanup, texture404 fallback,1440/390 inspector0fail/5warn under existing allowances; no physical-device FPS claim.

Historical physical-finish implementation (superseded by texture-detail pass): Requirement-change history,2026-11-04: user asked for slightly larger particles, then supplied gettyimages-1744328582-612x612.jpg and explicitly requested it for both particles and D. Increase point sizes ~25%, map actual supplied image to D face/bevels and sample matching UV regions on particles; coated iridescent physical finish. Texture cyan/pink/violet details supersede earlier colour-only material treatment on these objects. Purple/magenta background and timing retained. Material implementation authorized and verified for local review; no backend/deployment scope.

Requirement-change history,2026-11-03: user supplied screenshot palette for the current intro. Use dark aubergine, electric violet, vivid magenta and pale-pink highlights across clouds, D lighting and particles. Supersedes cyan/gold intro accents; original homepage theme and click-to-enter choreography retained. Implemented for local review, no backend/deployment scope.

Requirement-change history, 2026-11-02: user requests faster session startup/resume and explicitly excludes rejected/discarded ideas from active planning. Added compact checkpoints and focused startup instructions; website implementation remains paused. Earlier dated records below are history, not active scope or authorization.

Requirement-change history,2026-11-03: user selected the 3D D inside the intro as the clickable entry control, then requested colourful deep-space cinematic detail and transition into homepage. Supersedes the automatic4.2s exit and exclusively subdued intro palette. New colours apply to this scene/particles; original website palette remains. Skip remains immediate; loading watchdog must not dismiss a scene waiting for visitor input. No backend/deployment scope change.

Requirement-change history, 2026-11-03: user requested a complete homepage design taking appropriate typography, motion and layout ideas from all nine references while preserving 60% usability / 40% animation. User selected cinematic opening + clear service sections. Portfolio hold and final-price deferral remain in force. Detailed proposal and reference evidence are recorded in docs/superpowers/specs/2026-11-03-dofida-homepage-design.md.

Requirement-change history, 2026-11-03: user said font motion still felt fast and specifically included product animation. Superseded the first typography timing pass with slower text/media arrivals and time-based product scroll easing. Native scrolling, responsive controls, original colours and gentle lighting retained. Implemented and verified for local review; no backend/deployment scope change.

Historical discarded direction (superseded by original-theme restoration): Requirement-change history, 2026-11-03: user said the theme looked a little dark. Authorized a modest brightness lift within the purple palette: lighter global veil/task/navigation/dialog tones and brighter text/accent roles. Continuous fluid, gentle light and slower animation remain; discarded colour-gradient direction stays excluded.

Historical discarded direction (superseded by original-theme restoration): Requirement-change history, 2026-11-03: user said the first brightness lift still looked faint and requested brighter colours. Increase fluid exposure/saturation and use richer violet surfaces within the same purple family. Preserve readability, shared atmosphere and slower motion. No new gradient/production/backend scope.

Requirement-change history, 2026-11-03: user said the vivid version was too bright and requested the original theme. Revert brightness lifts, saturation/exposure boost and brighter surfaces; restore the pre-experiment purple palette. Keep slower animations and previously requested gentle light. Earlier brightness requirements are superseded and discarded.

Requirement-change history, 2026-11-03: user requested an Active Theory-like website opening, selected a sculptural3D D with particles, and delegated the space-emerging/coming-together direction. Add an original, skippable, once-per-tab intro blending into existing homepage; this supersedes immediate first-visit hero display only while the brief intro is active. Original colours/slow motion retained; no final brand-logo approval or backend/deployment scope.

Requirement-change history,2026-11-03: user said intro was not playing. Completed open-tab animation could not be replayed through page UI. Add an explicit Watch intro action; manual replay is independent of automatic seen/deep-link guards and preserves current customer state. Keep reduced-motion preference, original palette and existing intro duration.

## Purpose and scope

### Living-plan maintenance — confirmed 2026-11-02

- Keep all requested features mapped to build steps and acceptance criteria; distinguish confirmed requirements, proposals, completed work and unfinished work.
- Whenever the user changes requirements or priorities, update the affected roadmap steps and requirement-change history, and record the decision and next action in progress.md.
- Read both continuity files at the start of each session. Update progress.md alongside active work at meaningful milestones, after verification and before handoff so another session can continue from the files.
- Homepage design resumed by explicit user request on 2026-11-03. The selected direction is cinematic opening + clear service sections; user approved it and a full local preview is implemented. Backend work remains paused.

Requirement-change history entry, 2026-11-02: user reaffirmed persistent progress logging and a complete, continuously maintained feature/build plan. Preserved existing scope and history; no new website feature, design selection or implementation resumption is inferred.

Build a website selling creative services for Amazon and other ecommerce platforms across all niches, starting with the backend and then building the frontend. This is a living roadmap: update it whenever the user adds, changes, removes, or reprioritizes requirements.

**Confirmed:** backend-first development of both backend and frontend, ongoing maintenance of `progress.md` and `plan.md`, use of relevant skills to improve quality, and SEO optimization as part of development.

**Status:** backend implementation is explicitly paused at the user's latest "wait". Authorization hardening, local media/worker, protected delivery and paid change activation have focused passing tests. Latest build passed; 27 tests passed and two new public portfolio/contact tests are RED because implementation is missing. Full phase acceptance, external integrations, security review and production readiness remain outstanding. See docs/backend/handoff.md for exact next work; resume only when asked.

**Roadmap update:** P00-P11 retain their broad phase identities but now describe a creative-services platform. P12-P14 add private briefs/media, project tracking and public content. Execution order is dependency-driven, not numeric. The earlier physical-store roadmap is preserved in docs/history/plan-2026-10-30.md and is no longer the active plan.

## Confirmed requirements collected so far

- [ ] Use a fluid shader as the homepage's main animation, taking the existing purple cosmic background and its current colours in `samples/fluid-space/` as the starting point (confirmed 2026-11-03). Preserve the 60% user-friendly interface / 40% animation emphasis. Exact placement, final interaction and mobile/reduced-motion behavior remain to be planned. This does not approve every sample element or its entire page layout.

- [x] Website name: **Dofida**, confirmed 2026-11-01. Use this spelling/capitalization in customer-facing branding. A legal entity name, domain and final logo are not established by this decision.
- [x] Website design balance: **60% user-friendly interface and 40% animation**, confirmed 2026-11-02, superseding the earlier balance. This applies to website presentation, not services or service/package proportions. Treat the ratio as design emphasis, not a literal screen-area split. Specific effects and final logo remain subject to review.

- [ ] Offer Amazon listing and A+ content services, other ecommerce creative services, and 2D/3D videography, animation, and advertising videos across all niches.
- [ ] Build a pricing page and a transparent package builder covering deliverables, scope, revisions, and turnaround. Support both direct purchase of standard packages and custom quote requests. Final price amounts will be set after the frontend is complete; build configurable pricing support earlier using clearly synthetic test fixtures. Unconfigured prices must never become live charges. Quote approval/expiry rules and payment timing remain undecided.
- [ ] Provide a tracking/security code after ordering so customers can view completed work, current activity, progress, and relevant project updates. This is a key differentiator; access rules and progress calculation remain to be designed.
- [ ] Provide visual feedback and approvals: image annotations, video timestamp comments, version comparisons, and final approval.
- [ ] Provide service-specific guided project briefs with uploads and missing-requirement checks.
- [ ] Provide organized final delivery with labeled files, previews, agreed formats, and a delivery checklist.
- [ ] Organize and use the user-supplied portfolio archive and the designer’s public Behance work in the local preview. Full case-study asset import and public launch clearance are pending.
- [ ] Include before-and-after image showcases. Matching original and finished images are still needed; side-by-side versus slider presentation is not yet chosen.
- [ ] Display contact details and location: India. Website name is Dofida; legal business details, email, phone/WhatsApp, and any more specific address remain unprovided; a map is optional and unconfirmed.
- [ ] Include SEO foundations and verification throughout development, as detailed below.
- [ ] Include a per-deliverable gallery in project tracking so customers can see previews and distinguish completed work, items ready for review, work in progress, and items not yet started. The exact visual layout remains a draft at the user's latest direction.

## Backend architecture package

- Entry point and system diagram: [docs/backend/README.md](docs/backend/README.md).
- Feature workflows and module boundaries: [architecture.md](docs/backend/architecture.md).
- Database entities, relationships, constraints, indexes and transactions: [database.md](docs/backend/database.md).
- Identity, permissions, tracking access, media and database protection: [security.md](docs/backend/security.md).
- HTTP surface and frontend contracts: [api.md](docs/backend/api.md).
- Performance, jobs, deployment, monitoring and recovery: [operations.md](docs/backend/operations.md).
- Requirement traceability: [requirements.json](docs/backend/requirements.json).
- Exact planned files, interfaces and verification scenarios: [implementation-plan.md](docs/backend/implementation-plan.md).

Implementation baseline: TypeScript/NestJS 12, Node 24, PostgreSQL 18, explicit SQL migrations, private S3-compatible media adapters and configurable OIDC/payment integrations. Initial durable jobs and rate counters use PostgreSQL; Redis/BullMQ is optional later (execution.md records the tradeoff). Dependencies are installed and pinned; production providers are not configured. D01-D07 retain business/provider decisions needed for launch.

Architecture completion means design and cross-references were reviewed. Runtime evidence is recorded separately: the latest full test run built TypeScript and passed four foundation plus twelve real-PostgreSQL/HTTP tests. It does not establish full security, performance or launch readiness.
## Animation references and exploratory sample

The user supplied these nine references and confirmed the list is complete:

1. https://epic.net/
2. https://bdsn.club/
3. https://brand.dropbox.com/
4. https://apple.com/
5. https://unseen.co/
6. https://rive.app/
7. https://lusion.co/
8. https://uncommonstudio.com.au/ (currently redirects to https://uncommondesign.group/)
9. https://activetheory.net/

- [ ] Use the references to inform an original motion direction for this service business. Keep clear navigation, ordering, mobile usability, and reduced-motion access central.
- [ ] Review the user's reaction to the exploratory animation/UI sample before choosing the final visual direction.

Sample only: `C:\Users\Sushil\.codex\visualizations\2026\10\30\01a18c11-b759-7303-85f5-0b83fd57b179\creative-motion-sample.html`. It uses four thumbnail images exported from the supplied Behance portfolio, a composition reveal, pointer-responsive depth, an assembly slider, reduced-motion controls, and a short service/work preview. It is separate from the application and does not select a backend or finalize the website design. The user clarified that only a sample is wanted, then asked to keep what had already been created rather than remove sections.

Latest sample: `samples/motion-study/index.html`, with `scene.css`, `scene.js`, local portfolio assets and pinned Three.js under `vendor/`. The user rejected the slideshow/CSS direction as too simple. The replacement contains three procedural 3D product concepts, a dimensional product slide/turn transition, drag rotation, assembly controls, native-scroll camera/assembly choreography, contextual cursor feedback, a portfolio slider and service previews. Reduced motion removes the pinned hold and automatic movement. The prior sample and project dialog remain under `archive-v1/`. Actual checks and limitations are in `samples/motion-study/QA.md`. Visual approval remains pending; this does not finalize the production stack, branding or tracking layout.

- [x] Replace the rejected slideshow-based animation core with an interactive WebGL product study.
- [x] Verify desktop interaction and responsive views; record inspector allowances and limitations.
- [x] Add a more visible contextual cursor: trailing ring, Drag/View states, click feedback and magnetic controls; verify keyboard, mobile and reduced-motion fallbacks.
- [ ] Obtain feedback on the revised sample before treating any motion direction as approved.

Latest requested motion direction: the user discarded the cube and requested a fluid-shader space sample. samples/fluid-space/ now shows the supplied nebula/universe direction, with the floating ring removed and stronger fluid interaction. Scoped verification is recorded in its QA.md; broader sample polish remains incomplete. Use only the earlier screenshot's near-black, violet, cobalt, pink and peach palette; the newer screenshot supplies the universe reference. No production theme is finalized. Existing samples remain intact. The user confirmed **Dofida** as the website name on 2026-11-01, superseding the earlier ambiguous mention.

2026-10-31 refinement: user requested a universe background and supplied Screenshot 2026-10-31 195438.png as its nebula/star reference, then requested removal of the floating ring and stronger fluid touch effects. Implemented the ring-free nebula with pink/cobalt trails, cloud refraction and held-pointer swirls. Verified rendering/drag/pause/pulse and phone-sized overflow; recorded full-page QA findings and untested fallback/device limits in samples/fluid-space/QA.md. Backend development remains paused.

The user selected suggestions 1, 3, 4, and 6. Portfolio-linked ordering (suggestion 2) and a reusable brand library (suggestion 5) were not selected.

## SEO requirements — recorded for implementation

This is an implementation checklist proposal under the user's confirmed SEO requirement. No live site exists to optimize or measure yet. No extra skill installation is required; use official search-engine documentation and the relevant development, UI, and verification skills when needed.

Backend and content model:

- [ ] Support unique editable service/case-study slugs, page titles, descriptions, canonical URLs, publication status, and social-sharing metadata.
- [ ] Support image alternative text, captions, dimensions, and responsive media variants; record video titles, descriptions, thumbnails, and relevant playback metadata.
- [ ] Support public portfolio case studies with project context and before/after assets, distinguishing approved public work from private customer uploads and deliverables.
- [ ] Generate sitemap entries only for public canonical pages; exclude customer project records, review links, files, admin screens, and tracking-code access URLs.
- [ ] Protect customer data and files with server-side authorization. Search-indexing directives are not a substitute for access control.
- [ ] Plan redirects for changed published URLs and appropriate not-found responses for missing content.

Frontend and public content:

- [ ] Research customer search intent and target markets before finalizing page copy; example phrases discussed in chat are not validated keyword research.
- [ ] Create useful pages for distinct services, supported by relevant portfolio work, process, deliverables, pricing, and FAQs where useful. Serving all niches does not imply generating repetitive pages for every niche or city.
- [ ] Render essential public page content and metadata in a form search engines can crawl; verify the chosen framework's actual output.
- [ ] Use descriptive headings, URLs, navigation, internal links, and appropriate canonical/indexing directives.
- [ ] Optimize portfolio and before/after images for discovery, quality, accessibility, responsive loading, and page speed.
- [ ] Optimize public video pages with accessible players, stable thumbnails, descriptive content, and accurate video structured data where appropriate.
- [ ] Add truthful organization and breadcrumb structured data where applicable; validate supported markup without promising special search-result treatment.
- [ ] Display accurate contact and India location information using only details the user supplies.

Launch and ongoing checks:

- [ ] Verify sitemap/robots behavior, canonical tags, titles/descriptions, rendered public content, internal links, redirect behavior, and exclusion of private content.
- [ ] Check mobile usability and measure public-page performance, including the impact of images, comparisons, animation, and video.
- [ ] Configure Search Console for the chosen domain and submit the public sitemap when domain access is available.
- [ ] Define measurement for search visibility, qualified enquiries, and orders; confirm analytics configuration before collecting visitor data.
- [ ] Record baseline results and revisit indexing, content, and enquiries after launch. Do not mark ranking gains or traffic improvements complete without measurements.

Primary references checked on 2026-10-30:

- Google SEO Starter Guide: https://developers.google.com/search/docs/fundamentals/seo-starter-guide
- Google image SEO guidance: https://developers.google.com/search/docs/appearance/google-images
- Google video SEO guidance: https://developers.google.com/search/docs/appearance/video

## Tracking rules

Project tracking preview: on 2026-10-30, generated an exploratory desktop image at `C:\Users\Sushil\.codex\generated_images\01a18c11-b759-7303-85f5-0b83fd57b179\exec-eebb9950-0133-409f-a888-ba4c3649f957.png`. It proposes code lookup, completed milestones, current activity, recent updates, a review action, delivery checklist, and target delivery. All names, dates, percentages, revision counts, and deliverables are sample data; the visual and business rules have not been approved or implemented.

Later gallery and approval-state image iterations exist, most recently `C:\Users\Sushil\.codex\generated_images\01a18c11-b759-7303-85f5-0b83fd57b179\exec-78321e21-cbfc-4f25-bcea-b303b2e92c22.png`. The user subsequently explicitly said the design is not final and to leave it. Preserve the per-design visibility requirement, but do not treat any screenshot as final approval. Review-detail and mobile images were not generated.

- Use `[ ]` for outstanding work and `[x]` only for work completed and verified.
- Keep stable phase identifiers so progress entries can reference them.
- Record scope changes in **Requirement changes** and update the affected steps in the same work session.
- Record implementation evidence and verification results in `progress.md`.
- Split steps into concrete tasks as requirements become clear; do not silently choose business rules.
- Capture newly discovered work, deferrals, and dependencies before moving on.

## Skills and working method

Apply skills when their scope matches the current work; read their instructions when activating them. A skill listed below is planned for its relevant stage, not a claim that it has already been used. Product quality is established through review and verification; it cannot be guaranteed by the number of skills invoked.

| Stage | Relevant skills | Intended result |
| --- | --- | --- |
| Requirements and design | `superpowers:brainstorming` | Understand the store, compare approaches, and document business rules before building. |
| Implementation planning | `superpowers:writing-plans` | Turn agreed scope into small, ordered tasks with concrete verification steps. |
| Isolated implementation | `superpowers:using-git-worktrees`, when isolation is needed | Protect existing work and keep the implementation workspace clear. |
| Backend features and fixes | `superpowers:test-driven-development` | Verify important behavior, failure paths, and regressions with meaningful tests. |
| Unexpected behavior | `superpowers:systematic-debugging` | Find and verify root causes before changing code. |
| Reviews | `superpowers:requesting-code-review`, `superpowers:receiving-code-review` | Check the implementation against requirements and evaluate feedback with evidence. |
| Storefront and admin UI | `design-taste-frontend`, `impeccable`; `hallmark` for a new design where useful | Establish an intentional visual direction, usable workflows, accessibility, and responsive behavior. |
| Customer-facing writing | `humanizer:humanizer`, when prose needs editing | Keep product copy clear and natural. |
| Completion and release | `superpowers:verification-before-completion`, `superpowers:finishing-a-development-branch` when applicable | Run relevant checks, report evidence, and integrate verified work. |

Media generation, spreadsheets, documents, video, hosted-site builders, account connectors, and other specialized skills become relevant only when a corresponding deliverable or integration is needed. Select one coherent implementation workflow rather than combining competing deployment or authoring systems.

## Quality gates

These gates apply as the corresponding features are implemented. They are outstanding work, not evidence of a finished application.

- [ ] Trace every confirmed requirement to an implementation task and a check or review criterion.
- [ ] Validate inputs at API boundaries and enforce administrator permissions and record ownership on the server.
- [ ] Verify session lifecycle and credential handling for the chosen authentication method.
- [ ] Use an explicit currency and rounding strategy; verify totals against stored product prices instead of trusting client totals.
- [ ] Exercise concurrent quote acceptance, checkout retries, duplicate payment events, refund races, stale approvals, transaction failures and cancellation recovery.
- [ ] Test against the selected database for behavior that depends on transactions and constraints.
- [ ] Verify migrations from a clean database and the upgrade path for later schema changes.
- [ ] Run relevant automated checks, type checks where supported, linting, and production builds before claiming the affected work is complete.
- [ ] Review dependency versions and relevant advisories before release; document unresolved findings and their impact.
- [ ] Inspect frontend screens in a real browser for layout, keyboard access, loading/error states, and the complete buying journey.
- [ ] Agree on realistic traffic and performance targets before load checks; record measured results.
- [ ] Exercise the purchase flow in a production-like environment, including provider sandbox events where required.
- [ ] Verify operational health checks, log redaction, backup restoration, and deployment recovery for the chosen hosting setup.
- [ ] Complete a requirements and code review, resolve material findings, and record known limitations before launch.

## Implementation phases

Read the detailed steps and contracts in docs/backend/implementation-plan.md. Dependency order: P02 -> P03 -> P04 -> P05 -> P06 -> P07 -> P12 -> P13 -> P08 -> P14 -> P09 -> P10 -> P11. Feature-local work may be refined when the architecture is accepted; financial/access rules cannot be guessed into production.

## P00 — Persistent project context

- [x] Create plan.md, progress.md and AGENTS.md continuity instructions.
- [x] Preserve existing samples and historical requirements.
- [ ] Continue updating plans/progress at meaningful milestones and scope changes.

## P01 — Requirements and backend architecture

- [x] Record the confirmed creative-service features and both purchasing paths.
- [x] Document module boundaries, purchase/project/review/delivery workflows and proposed integration interfaces.
- [x] Document the logical database, security controls, API surface and operational targets.
- [x] Map every requirement to implementation phases and acceptance criteria.
- [x] Complete independent architecture review and resolve material findings.
- [ ] Settle D01-D07 as required: identity, tracking visibility, payment provider/markets, package/scope policy, hosting/retention, communication and tax/invoicing.

Completion: a reviewable architecture covers confirmed scope and makes all unapproved defaults explicit; implementation readiness requires the relevant decisions to be settled.

## P02 — Backend foundation

- [ ] Select/pin supported runtime and dependency versions; initialize workspace/tooling and version control as appropriate.
- [ ] Finish local/test infrastructure: PostgreSQL and configuration validation are implemented; PostgreSQL initially provides durable jobs/rate counters. Private storage and worker verification remain; Redis is an optional future adapter.
- [ ] Implement health/readiness, safe errors, logging/redaction, migration commands and restricted DB roles.
- [ ] Implement transactional outbox/inbox, worker lifecycle and recovery after queue loss.
- [ ] Verify empty/upgrade migrations, runtime role denials and startup/dependency failure behavior.

Completion: an executable local backend and worker have verified dependencies and durable event handling.

## P03 — Accounts and access

- [ ] Implement verified guest/customer identity and invited staff identity using the chosen provider.
- [ ] Implement cookie sessions, CSRF, MFA for staff, revocation and recovery.
- [ ] Add customer/project membership and server policy checks with runtime database restrictions.
- [ ] Verify cross-customer access denial, privilege escalation prevention and pooled-context cleanup.

Completion: every private operation has tested actor/resource authorization; anonymous identity cannot claim an order.

## P04 — Service catalog and package pricing

- [ ] Model listing, A+, ecommerce, 2D/3D video/animation/ads services across niches.
- [ ] Add versioned packages/options, deliverables, turnaround, included revisions and brief templates.
- [ ] Implement publish/pause and public pricing reads; preserve historical revisions.
- [ ] Support packages awaiting final pricing without interpreting missing amounts as zero or enabling checkout; defer real rate entry until after P10.
- [ ] Verify server money calculation, allowed combinations, currency/quantity bounds and draft exclusion.

Completion: service/pricing data is versioned and purchase totals are computed by the server.

## P05 — Checkout and custom quotes

- [ ] Implement buyer-bound expiring checkout intents and idempotency records.
- [ ] Implement custom enquiry, sent quote revisions, supersession, expiry and exact-revision acceptance.
- [ ] Verify concurrent acceptance, intent ownership, changed prices and same-key/different-body conflicts.

Completion: both purchase paths produce one immutable, authorized purchase source under retry/concurrency.

## P06 — Orders and project creation

- [ ] Persist purchased scope/amount/policy snapshots and required payment obligations.
- [ ] Create exactly one project per initial order item with correct ownership; change-order items extend the same project.
- [ ] Implement readiness blockers, permitted order/project transitions and audited hold/cancellation behavior.
- [ ] Verify duplicate requests, ownership derivation and saved-work preservation on payment failure.

Completion: confirmed orders consistently create trackable projects; creative work cannot start before configured readiness.

## P07 — Payments and refunds

- [ ] Integrate the approved provider in sandbox using server totals and hosted checkout.
- [ ] Verify raw webhook signatures, account/amount/currency and durable event deduplication.
- [ ] Handle pending/failed/captured/refunded states, ambiguous timeouts and reconciliation.
- [ ] Reserve refundable amounts safely and prevent duplicate/over-limit refunds.
- [ ] Verify the full sandbox flow including retries, delayed events and provider outages.

Completion: verified provider state drives payment obligations; browser redirects and retries cannot duplicate financial effects.

## P12 — Guided briefs and private media

- [ ] Implement versioned brief drafts/submission, missing requirements and authorized override.
- [ ] Implement project-scoped resumable uploads, quotas and quarantine processing.
- [ ] Bind scans to exact object versions/checksums; isolate scanners/transcoders and generate safe previews.
- [ ] Implement authorized short-lived file access and processing/error/retry states.
- [ ] Verify unsafe files, overwritten uploads, oversized requests and cross-project asset links.

Completion: briefs are actionable and no private/unscanned media is unintentionally exposed.

## P13 — Project tracking and design gallery

- [ ] Implement assignments, activated milestone scope and reproducible weighted progress.
- [ ] Publish client-safe project updates and estimated delivery changes; keep internal notes private.
- [ ] Issue/rotate/revoke secure tracking codes; implement minimal and verified project sessions.
- [ ] Show individual design previews and separate work-completion/review states through scoped gallery APIs.
- [ ] Verify OTP/code abuse, revocation, null/unplanned progress, changed scope and cross-project denials.

Completion: tracking is useful, reproducible and limited to the permitted project/data scope; layout remains unfinalized.

## P08 — Reviews, revisions and organized delivery

- [ ] Implement version-bound image annotations, timestamp comments and thread resolution.
- [ ] Implement authorized version comparison, stale-action handling and explicit final approval.
- [ ] Enforce purchased revision entitlements; excess scope requires a separately accepted change quote.
- [ ] Create immutable labeled delivery manifests, asynchronous archives and protected downloads.
- [ ] Add essential status/review/delivery notifications through durable jobs.
- [ ] Verify new-version approval reset, revision races, cross-project archives and release/payment gates.

Completion: customers can review the correct version and receive only authorized final files; history remains auditable.

## P14 — Public portfolio, before/after, contact and SEO data

- [ ] Model and publish supplied portfolio work with provenance and approved public media.
- [ ] Store explicit before/after pairs; obtain matching originals before publishing comparisons.
- [ ] Store supplied contact facts/India location and private contact enquiries with abuse limits.
- [ ] Implement public slugs/metadata/canonical paths and sitemap eligibility; unpublish invalidates caches.
- [ ] Verify drafts/private records/files cannot leak into public content or sitemap output.

Completion: the frontend can consume accurate, publishable content with SEO-ready fields and safe media separation.

## P09 — Backend integration and readiness

- [ ] Generate and validate OpenAPI/client contracts for actual implemented routes.
- [ ] Exercise purchase/quote -> payment -> brief -> tracked work -> feedback/approval -> delivery.
- [ ] Run authorization, session, file, webhook, concurrency and fault-recovery integration tests.
- [ ] Measure the operations.md load/query/latency targets with representative data and normal controls.
- [ ] Perform backup/object restoration, deployment recovery and incident runbook drills.
- [ ] Run type/lint/build/dependency checks and record real limitations.

Completion: implemented backend flows and operating procedures have actual test/measurement evidence.

## P10 — Storefront, customer portal and staff interface

- [ ] Apply the confirmed 60/40 website-design balance: prioritize a user-friendly interface while giving animation a substantial supporting role. This does not change the service offering. Review motion placement and reading/task usability together; exact effects remain proposals until agreed.
- [ ] Finalize approved responsive layouts, branding and navigation independently of backend contracts.
- [ ] Build services/pricing, portfolio/comparisons, contact, checkout/quotes and account flows.
- [ ] Build tracking gallery, briefs/uploads, review/comparison/approval and final delivery screens.
- [ ] Build staff content/order/project/assignment/review/delivery controls with permitted actions only.
- [ ] Finish reviewing the paused fluid-space palette-only sample and adopt motion only after review; the transforming-cube idea is discarded.
- [ ] Verify keyboard/mobile/reduced-motion/loading/error states, public SEO output and frontend performance.

Completion: real customers/staff can complete the agreed journeys through accessible, verified screens.

## P11 — Deployment and launch

- [ ] Confirm actual domain, hosting/budget/region, providers, contacts, prices and business policies.
- [ ] After P10, enter approved final prices and rerun calculation/checkout/payment tests before enabling live purchases. Earlier tests use explicit development/sandbox fixtures only.
- [ ] Configure isolated production services/secrets, HTTPS, provider callbacks and migration deployment.
- [ ] Validate monitoring/alert ownership, backups/PITR, object recovery and rollback procedures.
- [ ] Check public SEO/indexing, sitemap, privacy boundaries and full production-like smoke flows.
- [ ] Record measured baseline, unresolved risks and maintenance responsibilities; publish within authorized release scope.

Completion: the agreed release is deployed with observed health, tested recovery and an accountable operator.

## Deferred or conditional features

Marketplace sellers, physical stock/shipping, subscriptions, wishlists, loyalty, unrelated recommendations, an Elasticsearch cluster and microservices are not part of the agreed baseline. WhatsApp/SMS, a map, multi-currency, accounting integration and additional analytics require concrete provider/business decisions. The cross-project reusable brand library and portfolio-linked ordering were not selected. Do not add them by inference.
## Requirement changes

- **Package selection coverage:** User requested all service categories in Standard package. Added four starting scopes for listings, stores, marketing and operations and grouped all seven scopes by category. No acceptance count change.

- **Services dropdown refinement:** User requested improving the category menus on the Services page. Updated the directory accordion and preserved existing service detail and brief routes.

- **Unified portfolio presentation:** User requested integrating the added projects into the main Work collections. The standalone Behance section was removed and the earlier anchor redirects readers to the collection navigation. No acceptance count change.

- **Behance portfolio source reauthorized:** User requested adding remaining public projects from the designer’s profile to the local Work page. Existing archive project pages stay in place. No acceptance count change.

- **Pricing content confirmed (2026-11-21):** User instructed us to use the supplied USD service rates and scope limits. Added both supplied bundles and the ongoing SEO rate to the local pricing preview. These display prices are quoted through the existing brief and contact paths.

- **Linear-inspired Pricing (2026-11-21):** User selected Linear as the pricing reference. Replaced the Blueprint lineup with aligned scopes, a separate custom-brief action and an expandable comparison. Preserved Dofida’s brand, package selection contracts and deferred prices. No denominator change.
- **Remaining backend work authorized (2026-11-21):** Resume the backend roadmap and verify available implementation with disposable infrastructure. Live prices remain deferred. Hosted provider configuration, spending, live payments and public rollout retain their existing prerequisites. No denominator change.
- **Featured Work motion:** User approved adding and showing the recommended Codrops-inspired artwork reveal. Scoped to project selection. No denominator change.
- **Home ↔ Work motion:** User requested a bidirectional page transition based on the supplied references. Applied the moving edge from Shape Overlays to Home and Work navigation. No denominator change.
- **Demo 4 motion:** User selected the layered SVG waves from Codrops Shape Overlays Demo 4 for Home ↔ Work. This supersedes the straight wipe. No denominator change.
- **Butterfly opening:** User specified the Dofida spelling, a pink opening, cream italic handwriting, and a full-screen pixel butterfly reveal into Home. Local prototype refinement. No acceptance-step denominator change.
- **Opening refinement:** User requested Unseen’s background as the color reference and more time for the intro. Warm blush and a slower 3.2-second sequence replace the saturated pink and two-second sequence. No denominator change.
- **Paper butterfly opening:** User requested white, smoother handwriting and blush paper butterflies that form from the screen and fly toward the viewer. This supersedes the pixel butterfly treatment. No denominator change.
- **Intro replay:** User requested a temporary Home button to play the animation. Replay is available alongside View work. No denominator change.
- **Butterfly appearance:** User requested smaller, clean butterflies without fold lines. Solid blush silhouettes supersede the faceted wings. No denominator change.
- **Pixel shader-style page breakup:** User requested a shader-like pixel effect for the page break. A fine radial dissolve supersedes large fragments, with the clean blush butterflies retained. No denominator change.
- **Pixel-to-butterfly morph:** User requested that the page pixels themselves form butterflies. Selected dissolved pixels assemble into wings before the silhouettes fly forward. No denominator change.
- **Allura trial:** User selected Allura to try for the opening wordmark. The preview uses white Allura with a left-to-right reveal. No denominator change.
- **Allura pen animation:** User requested invisible-pencil writing and depth against the blush background. Stroke-by-stroke masking and a pressed-ink edge supersede the straight reveal. No denominator change.
- **Intro playback on refresh:** Following the playback report, an explicit Home refresh now replays the intro. Routine navigation still uses the once-per-tab setting. No denominator change.
- **Butterfly density:** User requested more butterflies in the opening. Launch spacing decreased and silhouette size was preserved. No denominator change.
- **Opening wordmark scale:** User requested a smaller Dofida wordmark with more surrounding space, using Unseen as the reference. Responsive intro scaling updated. No denominator change.
- **Synchronized cinematic flight:** User requested a coordinated pixel-to-butterfly takeoff and forward, camera-like flight. Shared release timing and perspective projection added. No denominator change.
- **Center-first takeoff:** User requested that forward flight start from the center as the pixel transition begins. The central group now assembles and approaches first, followed by the outer swarm. No denominator change.
- **Butterfly swarm intensity:** User requested a stronger sense of butterflies rushing toward the viewer. Increased density and coordinated foreground passes across staggered depth groups. No denominator change.
- **Continuous butterfly transition:** User requested slightly larger butterflies and a transition without pauses. Increased scale and overlapped dissolve, assembly and forward flight. No denominator change.
- **Butterfly scale adjustment:** User requested a further 5% size increase. Shared assembly and flight scale adjusted. No denominator change.
- **Butterfly assistant proposal:** User requested a plan for a living butterfly that accepts voice or text and helps visitors navigate or plan a project. Proposal recorded for review. No denominator change.
- **Advanced butterfly conversations:** User requested comprehensive conversation coverage, including misspellings and unfinished speech. Added hybrid interpretation, multi-turn state and a release test matrix. No denominator change.
- **Opening transition retired:** User requested removal of the butterfly opening for a more professional first impression. Home opens directly. No denominator change.
- **Static pixel opening:** User requested the static Dofida name and pixel transition. Added an 800 ms opening and three preview styles. No denominator change.
- **Inkfish reference:** User requested an Inkfish-like opening. Upward staggered blocks replace the diagonal default. No denominator change.
- **Pixel opening pacing:** User requested slower, smoother motion. Default opening now uses a 1.2-second sequence and eased pixel edges. No denominator change.
- **Opening-only pixel sweep:** User requested a two-second opening and the earlier wave on return from Work. Internal navigation skips the opening. No denominator change.
- **Customer-focused About:** User requested an About redesign informed by existing references. Adapted Inkfish's clear explanation of what the studio does and how it works to Dofida's ecommerce customers. No denominator change.
- **Linked customer journey:** User requested improvements to Pricing, Start a project and Client Portal based on planned features. Implemented catalogue-to-brief handoff and next-action shortcuts with existing flows. No denominator change.
- **Start and Live redesign:** User requested replacement of legacy page layouts. The existing routes now render the current editorial design and reuse functional brief and portal logic. No denominator change.

- **Text cleanup scope:** User extended the cleaner text treatment to Home, Work and Services. Keep project metadata and customer actions legible while removing small visual clutter. No denominator change.

- **Services direction:** User requested premium interactive category options and preferred leaving product examples to Work. Replaced the image-led directory with colored category disclosures informed by Instrument and ustwo. No acceptance count change.

- **Services page:** User authorized redesign using reference ideas with an original approach. Added archive-backed deliverable examples and simple expandable catalogue. No denominator change.

- **Color direction:** User requested a color-theory refinement. Warm neutral surfaces and related plum/lavender hues, with lavender reserved for emphasis. Preview only.

- **Work return navigation:** Added direct Back to home links to the Work index and details after user reported that Back did not reach the homepage. No acceptance count change.

- **Archive-led Work design approved:** User authorized the proposed Work update. Selected ten archive project sets with direct category jump links and credited project galleries. Public launch remains pending asset clearance. No acceptance count change.

- **Work portfolio scope:** User requested a broader artwork-led direction based on the existing image collection. Proposed featured project and direct category jump links, with existing no-filter decision retained. No acceptance count change.

- **Work index navigation:** User rejected filters in favor of simpler navigation. Replaced the filter form with three direct project jump links. Previous filter implementation is historical.

- **Linked-page implementation:** User requested building the linked pages starting with Work, guided by the closest references. Work uses Unseen and AMZEXACT as visual and browsing references, Exo Ape for image emphasis, and Locomotive for case-study structure. No acceptance count change.

- **Homepage showcases approved:** User approved all four ideas: interactive featured work, three deliverable views, case-study handoff and example delivery. Example files are illustrative. No acceptance count change.

- **Homepage typography scope:** User clarified creative typography applies across homepage text. Added consistent type roles and authored section emphasis. Existing entrance motion decision retained. No acceptance count change.

- **Hero typography:** User approved the 450 ms, 8 px italic-line settle. No other landing text gets an entrance animation. Default text renders immediately and reduced motion skips the effect.

- **Hero divider clarification:** Restore before/after divider and follow mouse x inside the frame without a click. Prior whole-artwork motion was a misinterpretation and is superseded.

- **Hero motion correction:** User requested automatic mouse-direction movement in the product frame. The comparison line and wipe are historical. Artwork follows the mouse and centers on exit, with static art for touch or reduced motion. No acceptance denominator change.

- **Navigation styling:** User requested more visually distinctive buttons drawing from the reference sites. Implemented references-informed navigation styling within the homepage preview, with existing routes retained.

- **Homepage art direction refinement:** User requested a more distinctive UI, more considered buttons and typography informed by the references. Implemented editorial composition, strong display type and goal-based service selection in the local preview. No denominator change.

- **Interactive homepage:** User requested stronger reference-informed motion and interaction. Added product-led opening, direct artwork comparison, and portfolio motion. Preview only, no acceptance count change.

- **2026-11-20:** User authorized building the research-led homepage in the local preview. Added the implemented product study, direct navigation and intro-to-footer customer journey. No new acceptance steps.

- **Discarded entrance concept:** User dropped the cosmic arrival, planet reveal and prototype direction. Earlier notes about this approach are historical. No acceptance denominator change.

- **Cosmos detail:** User requested deeper, more realistic detailing. Prototype now uses multiscale texture, warped spiral arms and pink luminance variation. Two-second duration retained.

- **Entrance timing:** User set the standalone prototype duration to 2 seconds. No acceptance denominator change.

- **Cosmos prototype feedback:** User requested a less dust-like cosmos and slower, smoother motion. Revised the standalone prototype to 2.4 seconds to test the pacing. Production duration remains open.

- **2026-11-20:** User initially requested a short slideshow-style entrance, then discarded that approach in favor of realistic motion before the logo reveal. The earlier 3–4 second hold is historical. Left docking remains confirmed. Exact timing and visual treatment are open.

- **2026-11-20:** User confirmed the logo holds for approximately 3–4 seconds at entry before docking on the left. Starting position is pending. No acceptance count change.

- **2026-11-20:** User approved Tailwind for the new Dofida frontend alongside CSS Modules. Updated the visual system scope. No additional acceptance steps.

Standalone image task (2026-10-31): create one Amazon listing product image from the supplied olive wallet photograph using relevant skills. This is separate from website implementation. Proposed execution: white square background, same visible wallet construction, remove display cards, no added claims; verify the output against the reference before delivery.

Confirmed refinement: add subtle realistic detail. Interpret as faithful visible grain, stitching, edge depth, clear-window reflections and soft lighting, without inventing product features or adding marketing text.

Status: paused at the user's explicit "wait" instruction. Await further steering before generation, refinement, or final QA.

| Date | Request or change | Plan impact |
| --- | --- | --- |
| 2026-11-01 | Supply screenshot clarifying the intended Igloo reference is a dense 3D particle sculpture. | Supersede concept 04's large-block interpretation. Generated granular-particle concept 05 with space backdrop and illustrative dispersion/reformation; final logo/live animation remain pending review. |
| 2026-11-01 | Refer to "igloo.ic" animation and make the Dofida logo. | Reviewed likely reference www.igloo.inc live; generated cosmic segmented-assembly concept 04 with illustrative motion frames. Preserve space theme and 70/30 emphasis. Final logo and animation implementation remain pending review. |
| 2026-11-01 | Set website design to 70% creative, simple and easy to navigate, 30% animation; clarify this is not a service ratio. | Make this a confirmed visual-design principle for P10. Service scope/packages stay unchanged. No specific animation, logo or font is approved by the ratio; previous pauses remain in force for implementation. |
| 2026-10-31 | Give the wallet image a little more detail and a realistic look. | Refine material texture, stitching, pocket depth and clear-window reflections while retaining source construction. |
| 2026-10-31 | Create an accurate Amazon listing image from the supplied wallet photograph. | Standalone product-image deliverable; preserve visible product details, use white-background presentation and avoid unsupported claims. Does not resume paused website sample work. |
| 2026-10-30 | Start an ecommerce website with the backend first. | Establish P01–P09 before storefront implementation. Application features remain proposed. |
| 2026-10-30 | Keep a running progress log and update the plan across sessions and requirement changes. | Add P00, `progress.md`, `plan.md`, and future-session instructions. |
| 2026-10-30 | Use available skills to make the project as strong as possible. | Add stage-specific skill selection and explicit quality gates. Store type and application scope remain undecided. |
| 2026-10-30 | Clarify that the business sells creative services across all niches; build backend and frontend, backend first. | Supersede generic physical-store assumptions. Record the confirmed service scope; defer the final roadmap until intake is finished. |
| 2026-10-30 | Add code-based project tracking, pricing, selected suggestions 1/3/4/6, Behance portfolio, before/after showcases, contacts, and India location. | Record each confirmed feature above with unresolved business rules kept explicit. |
| 2026-10-30 | Optimize SEO as well as possible using available capabilities. | Add backend, content, frontend, launch, and measurement SEO tasks. No application or live-site optimization has been performed yet. |
| 2026-10-30 | Offer both ordering options. | Confirm direct purchase of standard packages plus custom quote requests. Detailed quotation and payment rules remain open. |
| 2026-10-30 | Show individual designs and which are completed in project tracking; later leave the layout unfinalized. | Add per-deliverable previews/statuses; keep image concepts as drafts. |
| 2026-10-30 | Supply nine motion references and request an animation/UI/UX sample, retaining sections already made. | Record references and an isolated exploratory sample; final design and production implementation remain pending. |
| 2026-10-30 | Add cursor animations, product sliding, and a richer original motion sample; creative choices delegated. | Create `samples/motion-study/` with interactive controls and responsive/reduced-motion verification; preserve backend-first application scope. |
| 2026-10-30 | Reject the slideshow/CSS sample as too simple; expect a more ambitious design and animation treatment. | Rework only the exploratory sample around real WebGL product interaction and camera/assembly choreography; preserve the earlier sample. Production visual approval remains pending. |
| 2026-10-30 | Add cursor animations to the current sample. | Implement a stronger contextual cursor with trailing/deforming ring, Drag/View labels, click feedback and magnetic controls, retaining native cursor for keyboard, touch and reduced motion. |

| 2026-10-31 | Propose a Transformers-inspired cube that transforms automatically on entry; then prioritize backend architecture. | Preserve the opening concept as deferred frontend direction; it is explicitly not scroll-triggered. |
| 2026-10-31 | Prepare architecture for all agreed features with database security, reliability and efficient performance. | Complete docs/backend/, trace requirements, replace the obsolete physical-store roadmap and record proposed defaults/launch decisions. |


| 2026-10-31 | Defer final pricing until the frontend is complete. | Build configurable pricing/schema/validation during backend development; use synthetic fixtures for tests; enter approved rates after P10 and verify before live purchase activation in P11. |
| 2026-10-31 | Consider fluid shaders with a space theme. | Record as a visual proposal; confirm whether it replaces or accompanies the automatic cube opening. Backend remains the priority; no shader implementation requested yet. |
| 2026-10-31 | Drop the cube; request a fluid-space sample using supplied black/violet/blue/pink/peach palette; then wait. | Cube is discarded. Standalone sample started in samples/fluid-space/ and paused at user request. Full roadmap/architecture wording reconciliation and final QA remain pending; no production theme approval implied. |
| 2026-10-31 | Clarify that the screenshot is a color-palette reference only. | Use near-black/violet/cobalt/pink/peach colors; create original layout, forms, typography and animation. Do not treat the reference composition or glossy shape as a design specification. Sample remains paused pending further direction. |

## Implementation ledger update — backend authorized

- Igloo reference correction, 2026-11-01: user supplied Screenshot 2026-11-01 161325.png to identify the intended dense granular particle sculpture. Supersede the large-block interpretation used in concept 04. Generated/displayed concept 05 at docs/brand/concepts/dofida-granular-particle-logo-05.png: fine silver granules forming a D, space theme, and illustrative dispersion/reformation. Exact motion cannot be established from the still; final logo/font/live animation remain unapproved.

- New logo motion reference, 2026-11-01: user wrote "igloo.ic"; search/live review found https://www.igloo.inc/ as the likely intended site. Observed wireframe entry, a lit 3D scene and separated floating blocks. Generated/displayed original concept 04 at docs/brand/concepts/dofida-cosmic-assembly-logo-04.png: silver segmented D, violet seams, universe backdrop and three illustrative assembly frames. Preserve 70/30 design emphasis. No final artwork/font or actual animation is approved or installed; await feedback. Reference is not approval of a full immersive site.

- Visual balance, 2026-11-01: confirmed 70% creative/simple/easy navigation and 30% animation for website design only. User clarified this does not refer to services. Updated requirements, P10 and change history. Specific motion/logo/font choices remain pending; this discussion does not resume paused generation or implementation.

- Cosmic transformation refinement, 2026-11-01: user clarifies that the fragment-reassembly logo motion must also express the space theme. Proposed image revision: starfield depth, violet/pink nebula flow and stardust gathering silver fragments into Dofida's logo in open space. User then explicitly paused before generation; no revised image or website changes were made. Wait for further instructions. The earlier industrial environment does not reflect the latest direction; final emblem, timings/trigger and implementation remain undecided.

- Transformation reference, 2026-11-01: user asks about a Transformers 4/Megatron-like logo transformation. Generated/displayed an original Dofida particle-reassembly storyboard: scattered metallic fragments, flowing swarm, partial D construction, resolved logo. Saved at docs/brand/concepts/dofida-fragment-to-form-storyboard-03.png. Still frames and 0–2.8-second timing are illustrative proposals; no final logo, duration, trigger or actual animation implementation has been selected. Earlier cube-opening concept stays discarded.

- Logo revision, 2026-11-01: concept 01 rejected. Logo must support future animation; user requests better ideas presented as an image. Generated/displayed a three-direction comparison with illustrative motion frames: Lightfold, Frame Shift and Signal, saved at docs/brand/concepts/dofida-motion-logo-directions-02.png (all proposals, none approved). Keep website font/logo installation deferred; no animation implementation is requested yet. Rejected concept is preserved as history.

- Brand direction, 2026-11-01: user requests universe/space-inspired typography and a Dofida logo, selecting a custom D with subtle shooting-star detail. Latest steering: show an image sample first. Generated and displayed concept 01, saved at docs/brand/concepts/dofida-logo-concept-01.png. Font replacement and logo installation are deferred pending feedback. The concept direction is confirmed; final artwork, font family, domain and legal entity are not. Scroll animation/backend remain paused.

- Website name, 2026-11-01: confirmed **Dofida**. Applied to the active fluid-space preview's header/footer, accessible home-link names, page title and description. Browser AX verified the updated title and both home-link names. Domain, legal entity and final logo remain undecided; scroll animation and backend stay paused.

- Trail repair, 2026-11-01: user reports glitchy star trail and authorizes smoothing/detail work. Replaced history-relative stamping/dashed segment resets with time-anchored pigment, rounded curves, individually fading silver core/edge filaments and distance taper. Fixed fast/sparse input losing the entire trail by retaining a clipped crossing segment. New actual-canvas tests reproduced failures before repair; afterward three trail checks pass (recent-region change 44.8% to about 0.55%, expired alpha zero, sparse trail visible), and three existing head checks pass. Syntax, live idle/pause/keyboard checks passed; no captured warnings/errors. Medium star styling remains; scroll animation/backend stay paused. See QA.md for limits and controlled detail screenshot.

- Scroll animation discussion, 2026-11-01: user raised webpage scroll animation, then explicitly paused before creation. Direction, scope and implementation remain undecided; review only was performed. Do not add a scroll animation until the user provides further direction. Existing medium cursor remains unchanged; backend stays paused.

- Cursor sizing, 2026-11-01: user requests medium instead of the larger star. Reduced normal head scale from 8.3 to 6.4 (about 23% smaller), hover 9 to 6.9 and click growth 2.4 to 1.8; backlight scales with head. Silver fill/yellow edge and movement trail/glitter remain. Syntax and 3/3 actual-canvas head checks passed; live screenshot reviewed (medium-star-preview.jpg). Broader flicker investigation remains deferred.

- Preview recovery, 2026-11-01: user requested a fix for the open fluid-space sample. Observed ERR_CONNECTION_REFUSED; restarted its local-only static server on 127.0.0.1:8767 serving samples/. Verified the rendered nebula page in the browser with no captured warnings/errors. No design change or backend resumption requested. Recovery command is recorded in progress.md; persistent hosting/startup automation remains outside this scoped repair.

- Current cursor request, 2026-10-31: add a small thin light emitting behind the filled silver star with its thin yellow outline. Implemented a short warm-white/yellow tapered glow opposite the latest movement direction; fixed head orientation and existing animated trail/glitter remain. Syntax checks and 3/3 existing head-render checks passed; live screenshot reviewed (silver-star-backlight-preview.jpg). Backend and broader flicker investigation remain paused.

- Current cursor refinement, 2026-10-31: user resumed only the solid-silver change and added a thin yellow outline. Implemented fully silver-filled head without a hollow centre, nested star or internal hatch lines; edge is soft yellow (#f5d77a, 1.1px). Existing shape, animated trail/glitter and no fixed tail remain. Syntax and 3/3 existing canvas checks passed; actual screenshot reviewed. Further flicker/disappearance work and backend implementation remain deferred.

- Latest pause, 2026-10-31: user requested a solid silver cursor star without any hollow/nested design, then said wait before implementation. Keep this change pending. Diagnostic reply clarified flicker/disappearance; the earlier rotation fix is verified only for angular snapping, not this broader symptom. Investigate visibility/rendering when resumed. All feature work is paused.

- Cursor bug fix, 2026-10-31: user reported flicker during back-and-forth movement. Reproduced a direction-wrap rotation snap in actual canvas regression checks (two failures before the fix). Detached star-head orientation from pointer angle; animated trail/glitter still follow motion. All three rendering checks passed afterward, including zero changed pixels across the leftward direction boundary. Browser interaction checked; broader performance/device limits remain.

- Clarified cursor refinement, 2026-10-31: removed only the short permanently attached tail from the silver star. Animated pastel-textured movement trail and glitter remain. Browser verified both the moving trail and a resting star without the attached tail; syntax checks passed. This supersedes the attached-tail icon direction; backend remains paused.

- Confirmed texture refinement, 2026-10-31: implemented broken/grainy pigment strokes, a bright core and uneven glitter flecks in the animated cursor trail, inspired by the supplied pastel reference. Retained silver and the existing universe background. Scoped syntax/browser verification passed; broader QA/device limits remain recorded. This supersedes discussion-only status for cursor texture, not the background design.

- Confirmed cursor direction, 2026-10-31: user rejected the polished eight-point cursor as too generated-looking, supplied two illustrated shooting-star sheets, selected the suggested second sheet/third row/third column design, and requested silver colour with sparks/glitter. Implemented an original slightly uneven double-outlined five-point star, attached swept silver tail, additional movement strokes and mixed small glints/grains. Syntax and live rendering/keyboard/pause/phone-fallback checks passed; broader sample/device limits remain in QA.md. Backend remains paused.
- New visual reference for discussion, 2026-10-31: user supplied 075bb33f7e4dafa58a80303300fcd7e1.jpg, a textured blue/yellow pastel shooting star, and asked for an opinion. Its rough strokes and uneven flecks may inform cursor or universe texture, but no replacement of the silver palette or background is authorized yet; clarify target before implementation.

- Confirmed cursor refinement, 2026-10-31: enlarge and clarify the star head further for customer visibility. Implemented an eight-point white star with a thin violet edge, approximately 30px across at rest and 32px over controls, while retaining the comet trail and accurate pointer centre. Syntax/live-render checks passed; screenshot saved. Production frontend approval and backend work remain deferred.

- Confirmed refinement, 2026-10-31: the user found the comet too small and the outer universe too dark. Enlarged the star head/tail/sparks, added peripheral fractal dust wisps and distant star clusters, and preserved readable text. Scoped syntax/browser/idle/mobile checks passed; evidence and limits are in samples/fluid-space/QA.md. Await user feedback; backend remains paused.

- Confirmed visual change, 2026-10-31: a more detailed shooting-star cursor now replaces the standalone universe sample's circular decoration. Added white star head, speed-responsive curved pink/violet tail, sparse fading sparks and click burst. Verified live drawing, idle stop, keyboard/native-cursor restoration, pause and narrow-screen fallback; QA.md records remaining device/reduced-motion verification limits. Ask for user suggestions when a material style decision needs input. Backend remains paused.

- Visual requirement history, 2026-10-31: add universe background from the supplied nebula reference; then remove the floating ring and strengthen fluid interaction. Implemented only in samples/fluid-space/, with scoped browser verification. This does not authorize backend resumption or finalize the production frontend design.

- Latest checkpoint: user explicitly paused work. Local upload quarantine/media processing, worker fencing/mail dispatch, protected final delivery and paid change-order activation now exist. The preceding full suite passed 27/27. Latest suite has 27 passes/two expected missing-feature failures for portfolio/contact; these routes are the next implementation when resumed. Async delivery ZIP generation and readiness/security/operational review remain incomplete.

- P02 active: local runtime, migrations, restricted roles, durable DB jobs, config and HTTP foundation exist; full readiness/recovery/load verification is outstanding.
- P03/P04/P05/P06/P07/P12/P13/P08 partial: email sessions, configurable staff OIDC, catalog/pricing intents, orders/quotes, billing events, briefs, tracking, weighted scopes, reviews and revision rounds are implemented with focused tests. Upload/scanning, delivery, worker entrypoint, content/SEO and hardening remain. Do not mark complete phases finished from these partial checks.
- See docs/backend/execution.md for technical rulings and progress.md for actual test evidence. Production prices/providers remain unconfigured.

### Session checkpoint — 2026-10-31

- User asked for a time estimate because the session is about to end. Save recoverable state; the backend objective remains authorized and incomplete.
- Full `npm.cmd test`: build successful; 16 tests passed, zero failed. Runtime integration tests use the restricted API role against studio_test.
- Resume from docs/backend/handoff.md. Security hardening comes before adding upload/delivery routes. Leave all complete-phase checkboxes unchecked until their full acceptance criteria are verified.
- Requirement history: backend implementation authorized on 2026-10-31; preserve final-pricing deferral and paused visual work. No production deployment or paid provider setup is authorized by this checkpoint.

### Requirement change — 2026-11-02: interface and animation balance

- Confirmed: 60% user-friendly interface and 40% animation supersedes the previous balance. Updated the active summary, confirmed requirement and P10 task. Specific effects remain undecided; planning comes before implementation.


### Requirement change — 2026-11-03: homepage fluid shader

- Confirmed fluid shader as the homepage main animation. Plan placement, interaction and device/motion fallbacks before implementation; retain 60/40 design emphasis. No specific existing sample is approved by this request.


### Requirement clarification — 2026-11-03: existing cosmic starting point

- User confirms the existing purple cosmic background, including its current colours, as the homepage fluid-shader starting point. This supersedes the earlier statement that no sample had been selected. Placement and final behavior remain open; implementation remains paused.


### Requirement change — 2026-11-03: portfolio source replaced

- User says not to use the existing portfolio material and will provide content. Replaced the active Behance-source requirement with awaiting user-supplied files. Do not import or publish previous previews; wait for the user. No files deleted.




Requirement-change history, 2026-11-03 (visual review): user requested an image reference of the proposed full homepage. Generated one preview-only full-page mockup and displayed it; no production asset or product code added. Detailed design approval remains pending. Image details are proposals, not new confirmed requirements.


Requirement-change history, 2026-11-03 (approval/build): user approved the visual concept, then specified following the reference websites instead of simply copying the concept image. Implemented separate full local homepage in samples/dofida-home/, verified/reviewed as recorded in QA.md. No backend/deployment scope resumed. Future step: user feedback, then authorized production integration when requested.

Requirement-change history, 2026-11-03 (detailed creative pass): user explicitly requested missing portfolio/showcase animation, distinctive typography/font styling and scroll treatment while remaining customer friendly, then reiterated detailed reference-led work. Implemented motion.css/motion.js, native controlled concept showcase and detail views, original cobalt artwork and licensed Archivo. Backend/deployment/actual portfolio hold unchanged. Scope and actual verification in docs/superpowers/plans/2026-11-03-dofida-motion-pass.md and samples/dofida-home/QA.md.

Requirement-change history, 2026-11-03 (unified fluid theme): user requested homepage theme throughout website, then specified fluid shaders blending into empty space. Updated current active frontend to shared aubergine/lavender system with one fixed viewport shader behind transparent areas, solid task surfaces, protected input routing, global pause/reduced motion. Replaces hero-only shader/pale working-section requirement. All actual verification at samples/dofida-home/QA.md; backend and production-page integrations remain paused.

Requirement-change history,2026-11-03 (opening continuity): user reiterated connecting homepage to rest, which still looked separate. Replaced changing hero/main brightness and separate full-width backings with one constant shared ambient treatment; same header size/colour/actions, shorter hero/closer next-section handoff. Task panels remain readable. Current preview ?v=continuous-4. No new routes, backend or deployment changes.

Historical requirement change — DISCARDED by user later2026-11-03 (space gradient): user requested space-like colour gradient. Replaced flat shared veil with navy/indigo/violet gradient and restrained blue-violet/magenta haze, repeated in navigation and working surfaces. Original fluid colours/renderer unchanged, no reset between hero/rest. Colour-only local refinement; no backend/deployment scope.

Requirement-change history,2026-11-03 (gradient discarded/lighting only): user explicitly discarded added space-gradient colour change and clarified changing light only. Original pre-gradient purple colours/surfaces restored; subtle brightness variation added with pause/reduced-motion/hidden/failure stopping. Gradient direction removed from active requirements/spec/design; historical entry above is not authorized scope. No backend/deployment changes.

Requirement-change history,2026-11-03 (type pacing): user requested balancing font animations that felt too fast. Slowed and reduced text travel, widened showcase copy reveal interval and eased footer font changes, retaining quick action feedback. Original palette, gentle lighting, native scroll and pause/reduced-motion behavior retained.










