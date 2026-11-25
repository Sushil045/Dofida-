# Falling-star intro implementation plan

> Execute inline with superpowers:executing-plans; one final fresh review. Directory isolation; repository has no Git.

**Goal:** Falling star through pink deep space opens into Dofida's original homepage.
**Architecture:** Existing optional intro bootstrap/lifecycle plus pure automatic timeline/path, a procedural universe module and a GPU comet module. Keep homepage app graph independent.
**Spec:** docs/superpowers/specs/2026-11-05-dofida-falling-star-design.md

- [x] Replace D policy/timing tests with automatic descent, delayed illumination/reveal, bounded finish and monotonic path tests; watch fail before implementation.
- [x] Implement intro-state.js, intro-universe.js, intro-comet.js and replace intro.js scene. Keep control/fallback ownership, simplify intro.css, update cache keys falling-star-21. No old D imports/resources.
- [x] Verify syntax/focused tests; actual falling/trail/cloud/reveal stages and final homepage; Skip/Escape/replay state; optional-module/GPU failure; desktop/phone layout and reduced/deep bypass (short-window physical interaction not separately retested). Inspect screenshots and fix defects. Fresh final review.
- [x] Update current DESIGN/QA/assets provenance/progress/plan; move replaced ideas out of active requirements and mark previous incomplete work superseded. Leave working preview open.

Review focus: comet reads as falling from above, tail behind head, no rigid beam/symmetric ring, no overexposed white frame, cloud texture survives pink light, smooth final cleanup without headline jump, preview availability, optional effects cannot disable customer controls.
