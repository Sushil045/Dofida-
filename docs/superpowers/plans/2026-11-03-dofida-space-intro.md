# Dofida Space Intro Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans inline, task by task.

**Goal:** Original sculptural D assembles inside colourful deep space, waits for a click, then disperses into the existing homepage.

**Architecture:** Small pure policy/timeline module plus a temporary Three.js scene. Motion and fluid lifecycle coordinate via root intro state and a completion event. Existing page remains the fallback.

**Tech Stack:** Vanilla JS/CSS, existing local Three.js/RoomEnvironment, Node test runner.

**Spec:** docs/superpowers/specs/2026-11-03-dofida-space-intro-design.md

## Constraints and review focus

Original homepage palette; colourful light/particles only in the intro. No sound/new dependency. Once-per-session, skip/Escape, reduced motion/deep-link bypass, loading/release watchdogs and complete WebGL cleanup. Visitor controls the hold duration. Coordinate hero entrance with the handoff and preserve user pause preference.

## Tasks

- [x] Write failing tests for intro eligibility and bounded timeline stages in `intro-state.test.js`; implement `intro-state.js`; prove green.
- [x] Build `intro.js` sculpture/particle sequence and `intro.css`, integrate index/motion/scene without touching shared fluid sources.
- [x] Browser verify normal/skip/repeat/deep-link/phone/reduced/fallback paths and disposal. Inspect actual scene images, correct defects, and verify customer control after intro.
- [x] Update QA/DESIGN/progress/plan and mark verified preview for user. No Git repository exists, so do not invent commits.

Implementation ruling: isolate the optional scene in independent `intro-bootstrap.js`, rather than importing it through motion/app. Failure injection proved the original control graph remains usable. Final review corrected tabindex restoration. User-authorized intro is an explicit late-title meter allowance; all other current checks retain existing scoped allowances. Evidence and limits: samples/dofida-home/QA.md.

## Interactive cinema refinement2026-11-03

- [x] Record confirmed3D D trigger, colourful cinematic detail and homepage handoff; replace automatic exit in the active spec.
- [x] Red/green timeline tests for indefinite hold and click-relative reveal. Add layered procedural nebula, coloured stardust/stars and accessible sculpture control. Preserve isolated fallback.
- [x] Verify actual desktop/phone images, keyboard entry/skip, crossfade/cleanup, reduced motion and failure paths; focused final review.14/14 tests; browser handoff/cleanup/focus/state checks, current injected failures and responsive captures passed within documented meter allowances.
- [x] Update evidence and continuity; leave the intro open for user review. Evidence and limits: samples/dofida-home/QA.md. Original auto-exit choreography is superseded historical work.

## Futuristic shard / aperture refinement2026-11-04

- [x] Record rejection of dust/simplicity; write failing4.6s timeline test then implement (14/14 focused suite green).
- [x] One instanced physical shard mesh, holographic per-instance UVs, curved paths/dolly/near-camera taper, clean held D. Replace flat fade with feathered nebula aperture and coordinated content arrival.
- [x] Browser early/late reveal, cleanup, Escape/state/focus and texture404 fallback; actual1440/390 images, fresh focused review.0fail/5warn within documented fixed-scene allowances; no device-FPS claim.
- [x] Update active continuity/spec/design/QA, stop own temporary QA server and leave preview for user.

## Detailed texture / colour pass2026-11-04

- [x] Record texture-over-gloss requirement and write failing fracture-order test; implement phase.fracture.15/15 focused tests green.
- [x] Custom source-grain/relief shaders, per-fragment texture crops/colour/edges, one-time image analysis and image-guided peel/release; remove reflection environment.
- [x] Flowing chromatic/carried-texture aperture and camera continuity. Fix prewarm flash, Skip/nav overlap and pause-dock appearance.
- [x] Live formed/peeling/colour/late-sequence review;1440/390 folds, replay/state/focus, module/texture/GPU-shader failure injections and final reviewer. Document QA limits.
- [x] Update continuity, stop own QA server and leave a clean visible preview.
