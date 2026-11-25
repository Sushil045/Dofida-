# Dofida motion reference study

20 November 2026. Research and implementation proposal. No application files changed.

## Animated Image Pieces

[Switch demo](https://tympanus.net/Development/AnimatedImagePieces/) · [Demo source](https://github.com/codrops/AnimatedImagePieces/blob/master/index.html) · [Pieces implementation](https://github.com/codrops/AnimatedImagePieces/blob/master/js/main.js)

The Switch demo uses a 14 × 12 grid. Fragments sample regions of one background image, then anime.js applies staggered translation, rotation and opacity. The old composition exits, the source image changes in the completion callback, and the new pieces assemble. An animation flag rejects overlapping selections. The demo waits for background images before removing its loading state.

Dofida application: update Featured Work on selection as it does now. Optionally pass one narrow crop or three broad rectangular masks across the incoming image in 260–320 ms. Keep one semantic image and a stable frame, and avoid animating any labels printed in the artwork independently. Rapid selection cancels and replaces the last reveal. Load the incoming preview before the swap when practical, with a usable fallback on failure. Keep touch and keyboard selection on the existing controls.

## Shape Overlays and Dynamic Shape Overlays tutorial

[Demo 3](https://tympanus.net/Development/ShapeOverlays/index3.html) · [Tutorial](https://tympanus.net/codrops/2017/10/17/dynamic-shape-overlays-with-svg/) · [Demo 3 JavaScript](https://github.com/ykob/shape-overlays/blob/master/js/demo3.js) · [Demo markup](https://github.com/ykob/shape-overlays/blob/master/index3.html)

These are the interactive demo and explanation of one technique. Demo 3 computes two edge positions using different cubic easing functions and joins them with a cubic Bezier curve. It rebuilds each SVG path's shape on requestAnimationFrame. Path layers start 200 ms apart, run for 600 ms each, and reverse the layer order on close. The markup uses Arapey alongside Source Sans Pro. The menu state and the moving decorative shapes are distinct parts of the implementation.

Dofida application: use a single clipped edge on the existing mobile menu panel. A shallow diagonal or curve that eases into a clean rectangular edge can suggest a sheet of artwork sliding into place. Reveal the panel in 220–280 ms and let the links be immediately actionable. Start with CSS and one optional decorative layer. Introduce SVG only if a changing curve meaningfully improves the effect. Retain the existing menu toggle, Escape behavior and focus return. Desktop navigation remains visible and stable.

## Page Preloading Effect

[Demo](https://tympanus.net/Tutorials/PagePreloadingEffect/) · [JavaScript](https://github.com/codrops/PagePreloadingEffect/blob/master/js/main.js) · [CSS choreography](https://github.com/codrops/PagePreloadingEffect/blob/master/css/effect1.css)

The first animation shows a wordmark and progress ring. The demo JavaScript then simulates loading, switches the container to its loaded state, and waits for the header animation to end before releasing scroll. The CSS scales and moves the logo, sends the fixed header upward, and staggers incoming content. This is an entry choreography demo, not a route-loading strategy.

Dofida application: use the order of emphasis only. The wordmark and navigation are already in their final positions. The existing hero emphasis uses 8 px of movement over 450 ms, once per tab session, with a reduced-motion guard. Keep the main offer visible from first paint. If further entry motion is needed, scope it to one accent line or one art crop. Omit progress simulation, scroll locking and a full-screen entrance overlay.

## Page navigation and typography decisions

- Prioritize the Work tile to case-study cover transition. The preview already opts into same-origin native view transitions and assigns matching artwork names. First verify that the shared image genuinely interpolates in the browser, then tune duration and crop continuity. Target roughly 300–350 ms. Keep anchor navigation, back and direct entry functional. A page-wide slide is unnecessary for routine Services, Pricing or enquiry navigation.
- Use typographic contrast for personality. Keep Space Grotesk for headline structure, Georgia italics for deliberate phrases, and DM Sans for reading and controls. Move an entire phrase as a unit, with no splitting of words or letters, no text under the artwork's edge, and no repeated entrance on lower headings.
- Give each surface one job: typography leads the first glance, the Work image mask signals a deliberate selection, and the menu edge responds to opening the menu. Service categories keep their current native disclosure behavior.
- Verification for a prototype: check desktop and phone widths, keyboard selection and menu closing, rapid switching, direct links and browser Back, reduced motion, and a slow image response. Observe transitions in a real browser. Destination links and reading order remain available without motion or JavaScript where the page already supports it.

First build candidate: the Featured Work image reveal. It is an isolated enhancement to an existing customer action and does not require a new dependency.
