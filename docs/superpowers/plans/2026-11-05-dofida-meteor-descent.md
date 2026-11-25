# Video-reference meteor descent and wake transition

> Execute inline with superpowers:executing-plans; one final fresh code review. No Git repository; existing preview directory isolation.

**Goal:** Recreate the supplied shooting-star video's depth and tapered streak motion, directed from above through Dofida's pink universe; replace the simple opening with a layered descent/dive/wake handoff.

**Reference/spec:** user https://youtu.be/vsiMkM2UG3k — AA-VFX, Shooting Stars-4K Classic Moving Backgrounds for Edits. Watched muted in browser at0–39s; many narrow luminous streaks, size/speed variation and soft foreground defocus. Use these motion traits in original shaders; no video download/embed or branding removal. Keep original homepage palette, existing falling-star lead, immediate Skip/replay/reduced/fallback and automatic7.6s cap. Backend/chatbot/deployment remain paused.

**Focal moment:** a depth-layered pink/lilac meteor field descends from above. The leading star draws the viewpoint through the field; foreground trails lengthen and pass, nebula folds advection/scale reinforce forward travel. A turbulent directional wake sweeps from upper region through lower screen to reveal the actual homepage, rather than an expanding circular hole or global fade. Camera travel settles before final cleanup and typography finishes before7.6s.

**Budget:** one extra batched draw for80phone/200desktop streaks. Layered shader blur profile, no fullscreen blur/bloom/new dependency. Existing5draws remain. Uniform animation only; noise budget unchanged. Maintain complete resource disposal. Serial GPU QA only following previous concurrent-capture issue.

- [x] Add tests for bounded dive/shower envelopes, overlap before reveal and settling/fade before cleanup; observe red, implement green.
- [x] Implement intro-meteors.js; integrate depth/travel/directional wake into intro-universe.js and intro.js; cache meteor-descent-22. Preserve lead path and customer control graph.
- [x] Live descent/dive/wake/arrival review; inspect phone/desktop captures, check normal finish/replay/Escape and graphics/module fallback, final fresh review. Run focused tests/syntax and scoped responsive inspector.
- [x] Update continuity/design/QA/assets; mark simple falling-star aperture as superseded historical, leave current preview open.

Review focus: descending direction, tails behind heads, no white wash/rigid rain grid, viewport/Skip separation, visibility of real hero while wake clears, no blur or transform on customer UI, no end-of-sequence jump, resource/failure isolation.

Ruling: regular batched quads replace instanced geometry; only800desktop/320phone vertices, still one draw and no per-particle CPU updates. This simplifies sole buffer ownership during investigation; it did not alone resolve capture failures. Added tested1M-pixel limit to bound large-screen intro load; original page renderer unchanged. Headless captures intermittently return CDP Internal error; actual playback clean, homepage baseline0fail5warn, final instrumented phone0fail3warn. Instrumentation changes error messages only, no rules/bypass/timing.

Final evidence:17/17tests/syntax, full live playback and lifecycle/fallback/state, corrected review P2/delta resolved. Final all-width instrumented inspector0fail5warn, all images viewed; rounded foreground heads inspected. Standard capture intermittency retained as runtime/tooling limit. Current preview tab25, reference video20paused; fault server545112stopped.
