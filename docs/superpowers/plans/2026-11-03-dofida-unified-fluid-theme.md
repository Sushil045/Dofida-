# Unified cosmic theme and ambient fluid

User explicitly requested blending the homepage theme across the whole website, then clarified the fluid shader should blend through empty space too. The only current active frontend is samples/dofida-home; other samples are historical. Apply the system to all built sections, navigation, dialogs and customer UI fragments; do not invent new production pages or resume backend work.

- [x] Move existing shader host to a single fixed viewport layer shared by the active page; no full-document-size framebuffer and no duplicated WebGL canvas. Preserve shader palette, bounds, pause, hidden-tab stopping and reduced motion.
- [x] Build shared dark aubergine/lavender tokens and continuous translucent section backings; fluid shows through margins/gaps. Give customer form/project surfaces solid readable backing. Blend hero transition and footer into same world.
- [x] Pointer interaction works in open background areas throughout page, excludes forms/links/dialogs and dense working panels; never block native scroll or clicks. Keep star cursor hero-only.
- [x] Verify actual shader pause, global visibility at lower sections, contrast and responsive overflow, all existing scope/dialog workflows, console errors and focused independent review.
- [x] Update QA, design system, roadmap and progress with actual evidence and current URL.

One runtime: viewport-sized fixed canvas, existing bounded pixel ratio/field textures. The motion scene remains native-scroll driven; media has its own artwork. No real portfolio or backend/deployment state changes.

Completed local refinement2026-11-03. Evidence: QA current section, three-viewport final inspector0fail/4warn with scoped allowances, live lower-margin inputs and pause/control protection, explicit contrast calculations, independent focused review. No production pages/backend/deployment work.
