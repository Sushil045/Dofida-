# Dofida Homepage Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement task by task in this session.

**Goal:** Build the approved full-homepage image as an interactive local preview.

**Architecture:** Separate vanilla ES-module page in samples/dofida-home; import unchanged fluid renderer. Keep local scope state and draft data in memory. Reuse original sample art across format illustrations.

**Tech Stack:** HTML, CSS, native JavaScript, existing Three.js renderer, Node test runner.

**Spec:** docs/superpowers/specs/2026-11-03-dofida-homepage-design.md; user approved generated visual reference 2026-11-03.

## Global constraints

- 60% usability / 40% animation, purple cosmic hero and clear pale working surfaces.
- No excluded portfolio work, fake clients, invented prices, live submission or backend changes.
- Scope categories only; native scrolling, reduced-motion parity, keyboard accessible controls.
- Existing sample remains intact. This workspace has no Git metadata; isolate in a new sample directory, no worktree or commit needed.
- Ruling: execute here with one final independent review; user approved the design and build request, so another execution-method permission is unnecessary.

## Review focus

- Removing all scope items must produce a useful empty summary.
- Browsing services must not silently change scope.
- Enquiry text must remain local and HTML-safe when reviewed/exported.
- Escape and close must restore focus after modal use.
- Narrow screens/reduced motion must keep all actions available.

### Task 1: Scope behavior and page composition

Files: samples/dofida-home/scope.js, scope.test.js, index.html, style.css, assets/.

Interfaces: `createScope()` returns `{toggle(id),add(id),items(),has(id)}` with canonical service IDs listing, aplus, films; items returns service records in canonical order.

- [x] Write and run failing node tests for add uniqueness, toggle removal, empty state, invalid ID and independent instances.
- [x] Implement scope model and run `node --test samples/dofida-home/scope.test.js`.
- [x] Create eight semantic homepage chapters matching approved image; original image and locally served licensed fonts.
- [x] Verify HTML structure and no historical portfolio links.

### Task 2: Interactive preview

Files: samples/dofida-home/app.js, scene.js.

Interfaces: scene initializes existing SpaceExperience on #space, exposes pause through #motion. app imports createScope, binds data-service and data-add independently; updates summary and local review with text nodes.

- [x] Wire service and film selections, category checkboxes, add buttons, process selection and sample tracking views.
- [x] Wire native dialogs for brief review, custom enquiry draft and tracking explanation; validate enquiry draft and export only on explicit click.
- [x] Wire responsive menu, Escape/focus restoration, reduced-motion controls and offscreen fluid stopping through existing renderer.
- [x] Run JS syntax checks and browser interactions including empty scope, unchanged browsing state, draft validation and dialog close.

### Task 3: Visual verification and handoff

Files: samples/dofida-home/QA.md, DESIGN.md, progress.md, plan.md.

- [x] Open local page on working preview server, inspect desktop/tablet/phone renders, repair any overflow and compare approved image.
- [x] Exercise pause/reduced motion and inspect console/network errors.
- [x] Independent final code review, resolve material findings, rerun affected checks.
- [x] Record actual results, limitations, asset provenance and current URL; show finished page to user.

Completed local execution: 2026-11-03. User steered reference-led design over literal image reproduction. Evidence, inspector allowances, review fixes and remaining production gaps recorded in samples/dofida-home/QA.md and progress.md. All boxes represent local-preview checks only, not production certification.

