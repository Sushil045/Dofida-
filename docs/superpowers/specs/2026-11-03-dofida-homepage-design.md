# Dofida homepage design

Date: 2026-11-03, Asia/Calcutta. Status: approved by user on 2026-11-03 and implemented as local preview. Subsequent user clarification: the reference websites lead the actual design; the generated concept image is a broad direction rather than a literal template. This document covers the complete homepage and its local preview interactions. Backend work and live payments remain paused.

## Intent

Help ecommerce brands understand Dofida's creative services, shape a useful brief, and choose between a package and a custom quote. Make the opening memorable without making the buying journey harder. The confirmed 60% usability / 40% animation principle describes emphasis, not a literal allocation of screen area or animation time.

## Selected approach

The user selected **cinematic opening + clear service sections** on 2026-11-03. An immersive dark experience throughout would give every task the same dramatic intensity. An editorial-first alternative would give less prominence to the already approved cosmic fluid animation. The chosen approach gives that animation a distinctive opening and provides calmer working surfaces below.

Concept: **From first impression to final delivery.** The page gradually moves from expressive creative possibility to concrete deliverables and customer control. The existing purple nebula opens the story; large product-format compositions explain the services; an actual selectable package summary makes the offering tangible; a clearly identified sample tracking interface explains the service after ordering.

## Confirmed constraints

- Dofida, India; Amazon listing/A+ creative, other ecommerce creative, 2D/3D films and ads across niches.
- Preserve the existing purple cosmic fluid renderer and its current colours as the main homepage animation.
- Both package purchase and custom quote journeys belong in the product. Prices will be entered after frontend completion.
- Customer tracking includes individual deliverable previews/statuses, review and approval, and organized delivery.
- Do not reuse existing saved portfolio images or earlier Behance work. Replacement portfolio content is pending.
- No invented testimonials, client logos, conversion claims, awards, turnaround guarantees or revision entitlements.
- Final logo is unresolved. Use a typographic Dofida wordmark for this proposal rather than installing the old raster logo concept.

## Reference study and transfer

These are design translations, not claims that Dofida owns the references' assets or exact typefaces.

| Reference | Evidence reviewed | Proposed contribution |
| --- | --- | --- |
| https://www.epic.net/en/ | Browser rendered homepage and screenshot: prominent project imagery, contrasting large type, restrained header | Art-directed compositions and readable hierarchy around dominant visuals |
| https://www.bdsn.club/ | Browser rendered homepage and screenshot: oversized tight sans type, generous white space, direct consultation action | Confident typography, quiet interface and decisive end-of-page action |
| https://brand.dropbox.com/typography | Official typography guidance; custom DB Sharp Grotesk and variable headline system | Expressive headline proportions, optical weight and a consistent type system |
| https://brand.dropbox.com/motion | Official motion principles: simplicity, understanding, feedback and subtle play | Short state changes that explain what happened; fewer simultaneous animations |
| https://www.apple.com/ | Current page structure and content via web reader | Clear service hierarchy, dominant media, concise explanatory copy and distinct next actions |
| https://unseen.co/ | Page structure and browser intro; screenshot captured intro/loading rather than completed world | Immersive brand atmosphere as a reference hypothesis; do not claim completed interaction inspection |
| https://rive.app/ | Current official page structure: interactive UI, examples and explained workflow | Responsive interaction states and a useful product-like demo |
| https://lusion.co/ | Browser completed hero screenshot and page structure: large media stage, compact controls, expressive scenes | One cinematic visual centre with accessible navigation and calmer explanatory content |
| https://uncommondesign.group/ | Rendered DOM: featured projects, services, collaboration and contact; screenshot was still transitioning | Service clarity and project-to-process progression; motion details remain unverified |
| https://activetheory.net/ | Browser reached canvas loading stage; web reader required JS | Atmosphere/depth inspiration only; completed scene and exact effects not verified |

Use public font distributions with their licences; do not extract proprietary fonts from these sites. Proposed pair: **Space Grotesk** for display and **DM Sans** for reading/UI, locally served if available. They provide a geometric creative voice and quieter controls. Confirm availability/licensing before installing. Fallback: system sans. Exact reference font matches are not assumed.

## Visual system

- Hero: existing near-black aubergine, violet, magenta and cobalt universe. White typography over a quiet portion of the scene; preserve legibility while the fluid moves.
- Working sections (updated 2026-11-03): dark aubergine with lavender-white reading ink, lavender actions and solid plum working panels. Transparent gaps share the global fluid; media retains its art-directed colours.
- Typography: large display headlines, short paragraphs, clear sentence-case control labels. Desktop hero roughly 96–144px, section headings 56–80px, body 18–20px, UI 16px. Mobile hero 48–64px and headings 34–44px; adjust line breaks rather than shrink all text.
- Geometry: 12-column desktop grid, maximum reading/content width around 1440px, 5vw outer margins; 20px phone margins. Use asymmetric editorial compositions with balanced visual weight.
- Media: large square-corner frames. Flat rounded-pill action buttons; straightforward inputs and visible focus rings. Avoid decorative borders around every content block.
- Spacing: 128–176px between desktop chapters, 72–96px on phones. Each adjacent section changes its composition.
- Wordmark: Dofida in display face with careful tracking. A full-width wordmark closes the page. No unapproved symbol added to the logo.

## Homepage, in reading order

### 1. Navigation and opening

Logo at left; Services, How it works and Build your package as clear destinations; Track a project as a utility action. On phones, an accessible Menu button opens a compact sheet; close with Escape and restore focus. Contact is available in the menu/footer.

Full opening viewport: the existing fluid universe, with the headline **Your product. / A new dimension.** and a plain service sentence: “Amazon listing design, A+ content and 2D & 3D films for ecommerce brands.” Primary action **Build your package**; secondary text action **Explore services**. Visible pause motion control. Content appears immediately, before WebGL finishes.

Updated by user request on 2026-11-03: the nebula is a single shared viewport-sized background through the whole active frontend. Native vertical scrolling reveals continuous dark branded sections; fluid remains visible in margins and open spaces while forms/project panels have solid reading surfaces. An unobtrusive scene hint can fade after the first interaction. The star cursor remains a hero-only enhancement, with the native cursor restored over controls and all working sections. No new cursor redesign is proposed.

### 2. Service selection

Heading: **Made for your next launch.** Three editorial rows: Listing design; A+ content; 2D & 3D films. Each has a short description, a concrete deliverable list and a clear **Add to package** control. Selecting a service changes only the adjacent large format illustration. Only Add to package changes the package selection lower on the same page.

Illustrations are original, code-drawn diagrams of deliverables: a listing image composition, an A+ module composition, and a film storyboard. They explain formats and are labeled as illustrations, never presented as completed client work. Use a large visual opposite the service text, then stack visual below active service on phones. Keyboard and touch perform the same selection as pointer input.

### 3. Scope in focus

A wide, dark film chapter: **Still images. / Moving stories.** Switch between listing, A+ and film to see how the output changes. Use the same original format illustrations in a larger composition, with concise labels for what the customer receives. Changing this view does not change package selections. A restrained depth shift between layers provides the second expressive moment after the hero. No fake film reel or play control before actual video exists.

This chapter is an explanation of capabilities, not a substitute portfolio. The eventual portfolio can replace this chapter's illustrative media with approved work while retaining its composition. No empty project grid, historical previews or invented brands.

### 4. Package builder

Heading: **Make room for your brief.** A pale working surface with service selection on the left and a readable scope summary on the right. The summary stays within its section on desktop; on phones it follows the inputs.

Select desired service categories. Quantities are offered only when confirmed catalog definitions exist; otherwise configure categories only. Existing confirmed catalog definitions take precedence over invented package tiers. Show selected categories and quantities, plus areas requiring a scope discussion. Leave price unset with customer-facing copy: “Request a quote for this scope.” Keep the frontend-first pricing schedule in internal documentation.

Primary action **Review your brief** opens a local review panel showing the choices. Secondary action **Discuss a custom project** opens a short local enquiry draft. Draft fields: project type, project description, email. Do not claim an enquiry was sent: connected submission is outside this preview. Keep draft fields in memory only, without storage or transmission. Provide a clearly labeled draft review/download action; download only after an explicit click. No live checkout, invented rates or accidental purchase path.

### 5. How work moves

Heading: **A clear path to delivery.** Four connected stages: Brief → Create → Review → Deliver. Use readable content rather than a decorative process diagram alone. Each stage explains the customer's next action: share assets, follow individual deliverables, annotate/review versions, receive organized final files. A short transition emphasizes the active stage when selected. All stages remain available without scrolling through a pinned animation.

### 6. Project tracking preview

Heading: **Know where every piece stands.** Show a labeled **Sample project** interface with deliverable names and statuses: In progress, Ready for review, Approved. Neutral original format thumbnails and dummy sample data only. Tabs switch between deliverables and the selected item's review/delivery view; text labels communicate status independently of colour. Selecting an item updates its detail pane.

The point is per-deliverable clarity, not an invented aggregate percentage. Show version labels and an example comment area, clearly illustrative. Do not promise real customer access or simulate a successful tracking-code lookup. Track a project opens a local explanatory panel until an authorized backend integration exists.

### 7. Questions before starting

Heading: **A few things, answered.** Native accessible disclosures covering services, starting with a brief, package versus custom scope, reviewing work and final delivery. State that exact price, turnaround, revisions and formats depend on agreed scope; do not invent policies. Answers should be short and concrete, and usable with keyboard or JavaScript disabled.

### 8. Contact and close

Large sentence: **What are you making next?** A direct action returns to the enquiry draft; a secondary link returns to package configuration. Show India as the location. Do not invent an email, telephone number or social accounts. Full-width Dofida wordmark and back-to-top link form the closing composition. Legal links appear only when actual destination content exists.

## Motion system and 60/40 application

The hero carries most expressive motion. The film chapter has one controlled layered transition. Everything else supports reading or user actions.

- Hero: reuse current bounded WebGL renderer, retain pause, offscreen/hidden stopping and fallback. Use one shared viewport-sized fixed canvas through the full page; never allocate a document-height framebuffer or a separate canvas per section.
- Entrance: short 400–600ms masked headline rise once; supporting copy and controls remain present immediately.
- Section reveals: 12–24px translation plus opacity, once, around 350–500ms. Never hide content unless JavaScript has initialized successfully.
- Controls: 140–220ms colour/position feedback. No moving hit areas, forced magnetism or floating form inputs.
- State changes: 180–300ms transitions between visual/service selections, with state announced where appropriate.
- Reduced motion: static nebula presentation, no cursor trail, no scroll depth or entrance movement; all content and controls remain usable.
- Touch/coarse pointer: no custom cursor; native scrolling; service selections by taps. Avoid hover-only content.
- No sound autoplay, entrance gate, long preloader or scroll hijacking.

## Implementation boundary and proposed files

Keep the existing vanilla HTML/CSS/ES-module stack. Build a separate `samples/dofida-home/` preview, preserving `samples/fluid-space/` as the renderer reference. Reuse renderer modules through imports rather than duplicate their shader internals. Scope the existing cursor to the hero through a wrapper or explicit enable/disable API; inspect its public methods before changing it.

Proposed files: `index.html`, `style.css`, `app.js`, `QA.md`, plus licensed local fonts if fetched. Shared renderer/cursor edits, if necessary, require focused regression checks against the existing sample. Backend routes, providers, payments and production deployment are outside this design task.

## Acceptance and evidence

- Homepage renders at 1440, 768 and 390px with no horizontal overflow or clipped headings.
- All navigation, service selections, builder choices, review panel, FAQ and mobile menu work with keyboard and touch-equivalent click actions.
- Builder selections survive opening/closing the local brief review; summary agrees with visible selections. No false submit/payment success.
- Escape closes dialogs/menu, focus is trapped/restored appropriately; visible focus, semantic headings, labeled fields and adequate contrast.
- Reduced-motion view exposes the same information and actions. Pause control stops the hero and decoration. Hero animation stops while offscreen.
- All explanatory artwork is clearly original illustration/sample content; excluded portfolio assets and links are absent from the new page.
- Capture desktop/phone screenshots and review composition and typography. Inspect console errors; verify local asset requests and renderer fallback.
- Run relevant JS syntax checks and meaningful interaction checks. Run existing cursor/renderer tests only if their shared implementation changes.
- Report actual results and any unresolved gaps in QA.md and progress.md. Local visual verification does not establish backend or launch readiness.

## Remaining inputs

Replacement portfolio files, final logo, real contact destinations, catalog policies and final prices are still pending. These do not prevent a useful local design preview. They do prevent presenting illustrative work as real portfolio or treating local draft flows as live customer services.

## Builder check — 2026-11-03
Independent reviewer found the design buildable without further user decisions. Incorporated four routine clarifications: customer-facing quote copy; separate browsing from Add to package; memory-only enquiry drafts with explicit download; categories-only builder until confirmed catalog quantities exist. Detailed design approval remains the next workflow gate.



## Requirement change: detailed motion and typography, 2026-11-03

User requested creative showcase/portfolio animations, distinctive font styling and scroll effects beyond the initial hero, then reiterated detailed work from the reference websites. This authorizes the implemented refinement in docs/superpowers/plans/2026-11-03-dofida-motion-pass.md. Current system uses Archivo variable display with DM Sans UI. Three original concept studies, detail dialogs and native scroll scene supersede the small initial storyboard chapter. Exact real portfolio is still awaiting replacement files. Sticky scene only on sufficiently tall desktop; normal flow for phones, short windows, pause and reduced motion. Masked type arrivals, staggered service controls, media opening, rolling nav and responsive footer type provide the motion layer beyond the fluid hero. No backend/deployment authorization change. Actual checks and limits are in samples/dofida-home/QA.md.

## Requirement change: shared fluid theme, 2026-11-03

User requested blending homepage theme across the whole website and explicitly clarified fluid shader blending into empty space. Implement shared dark theme and one fixed ambient shader behind all current sections, controls and dialogs. This supersedes the earlier hero-only fluid/pale section treatment. Scope covers the existing active frontend; no other production frontend pages exist yet. Use solid readable surfaces for customer tools, continuous ambient gaps, clear typography and global pause/reduced-motion support. Implementation plan: docs/superpowers/plans/2026-11-03-dofida-unified-fluid-theme.md.

Continuity correction2026-11-03: user rejected the remaining opening/rest visual separation. Supersede scroll-dependent ambient brightness and per-section full-width shading with one constant shared veil/background, same navigation treatment throughout and closer hero-to-Services spacing. No hero-end fade. Solid readable task surfaces remain. Implemented/evidence in theme.css and QA current continuity section.

Current lighting refinement2026-11-03: user discarded the added space-gradient colour change. Restore original purple colours and solid task/navigation surfaces; keep continuous page layout and existing fluid. User requested changing light only: slow subtle luminance variation on the existing canvas, no colour/palette changes. Pause/reduced motion/hidden/failed graphics stop it. The discarded gradient is not an active requirement.

Typography pacing refinement2026-11-03: user requested slower/balanced font motion. Current hero1100ms/stagger130ms, section lines1150ms/stagger110ms, nav rolls550ms and footer axes450ms; text travel reduced. Action feedback180ms remains. This supersedes earlier fast entrance examples. Original purple palette and lighting-only cycle remain.

## User-selected space intro update —2026-11-03

User selected an Active Theory-inspired sculptural3D D/particle opening and delegated emerging/coming-together direction. Implemented original4.2s assembly/dispersal before the first normal homepage view per tab session, with immediate Skip/Escape and deep-link/reduced bypass. This supersedes immediate first-visit hero display only while the intro is present. Original purple colours and slow motion remain; the D sculpture does not establish the final logo. Detailed design/verification:2026-11-03-dofida-space-intro-design.md and samples/dofida-home/QA.md.
