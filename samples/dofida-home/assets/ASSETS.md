# Asset provenance

## Product illustration

`product-study.webp`: original AI-created explanatory artwork, generated with the built-in image generation tool on 2026-11-03. Not client work. Source retained at `C:/Users/Sushil/.codex/generated_images/01a19f1f-bd8a-79e3-8fff-08a3667fd38a/exec-615f801e-7b03-4ae5-bca6-934526cfcdc4.png`. Converted to 1400px-wide WebP with Sharp, quality 88; no creative edits. Used in format explanations and explicitly labeled sample project previews.

Exact prompt:

> Generate a premium original ecommerce creative format illustration to use in a Dofida website mockup. Landscape 3:2 composition, no text, no logos, no UI, no watermark. A single elegant unbranded matte pale lavender pump bottle on a crisp rectangular plinth, set on pale lilac background. Rich folded lavender silk sweeps behind and to right of bottle, subtle cinematic studio illumination, refined product photography and 3D render hybrid. Bottle on left half, fabric occupies right half with negative space in upper right, cohesive deep purple/lilac-white palette. Beautiful realistic pump and soft subtle shadows, clear physical material, minimal sophisticated art direction, confident product scale. This is original explanatory sample artwork, no fake brand. Whole image framed square-on, suitable as large image in product listing service explanation and cropped detail thumbnails.

## Fonts

- `space-grotesk.ttf`: https://github.com/google/fonts/tree/main/ofl/spacegrotesk ; locally served variable font, accompanying `space-grotesk-OFL.txt`.
- `dm-sans.ttf`: https://github.com/google/fonts/tree/main/ofl/dmsans ; locally served variable font, accompanying `dm-sans-OFL.txt`.
- Both downloaded from the official Google Fonts repository on 2026-11-03. No reference-site font files were extracted.

## Existing renderer

Cosmic WebGL scene imports the project's existing `samples/fluid-space/engine.js`, flow/universe/shader modules, and the existing local Three.js vendor. Cursor subclasses existing `ShootingStarCursor` to restrict it to non-control hero areas. No shared source changes.

## Design reference

The user approved the generated full-page concept on 2026-11-03, then clarified that the reference websites should guide the actual build, rather than reproducing the image literally. Reference study and its inspection limits are recorded in the design spec. The concept PNG is not shipped as a website background or page image.

## Detailed motion pass additions

`archivo.ttf` from https://github.com/google/fonts/tree/main/ofl/archivo, locally served with `archivo-OFL.txt`. Archivo's licensed width/weight axes now provide display, secondary heading and wordmark roles. DM Sans remains the reading/control face. Space Grotesk is retained as an earlier unused asset, no longer preloaded or used by the current page.

`motion-study.webp`: built-in ImageGen original product concept, generated 2026-11-03. Source: `C:/Users/Sushil/.codex/generated_images/01a19f1f-bd8a-79e3-8fff-08a3667fd38a/exec-9f2c8b63-d428-421b-b552-de05e9fe5dfc.png`. Converted with Sharp to 1600px WebP quality 88. It is clearly presented as an original still motion-direction study, not client work or finished video.

Exact prompt:

> Original high-end 3D ecommerce product concept artwork for a creative studio showcase, landscape 3:2. One unbranded futuristic cobalt-blue running shoe floating diagonally above a deep electric blue cyclorama. Dynamic but elegant studio art direction, sculptural ribbed sole, carefully modeled blue mesh and translucent blue details. A single sweeping pale sky-blue satin ribbon passes behind the shoe to suggest a movement trajectory, leaving lots of open space upper left. Crisp hard rim lighting, rich blue monochrome, editorial product photography quality, realistic materials, dramatic restrained shadows. Large shoe filling frame on right-center, sole visible with graceful perspective. No brand marks, no logos, no text, no speed-line clipart, no watermark. Explanatory original product study, not real client work. Visually distinct from lavender skincare art; premium sport campaign mood.

3D intro2026-11-03 (original geometry): procedural beveled D geometry and seeded particles in intro.js. Existing locally-vendored Three.js/RoomEnvironment used under its existing MIT notice in samples/motion-study/vendor/THREE-LICENSE.txt. Sculpture is illustrative intro artwork, not final brand-logo adoption.

`intro-holographic.jpg`: user-supplied texture, explicitly requested2026-11-04 for D and particles. Copied unchanged from `C:/Users/Sushil/Videos/gettyimages-1744328582-612x612.jpg` (86,737bytes). Current custom shaders preserve its colours/micrograin/veins on D and fragment UV crops; a one-time pixel analysis guides contour peeling and fragment release. Earlier coated physical finish is superseded. User-provided local-preview asset; no generated-image or original-art claim and no inferred publication licence.

## Falling-star replacement2026-11-05
The active intro is fully procedural: original nebula, falling-star wake/head and distant-star shaders. No new raster assets or reference-site code/fonts/images copied. The supplied holographic JPEG remains only as historical source material, no longer imported by the active intro. Cosmic-swirl supplied image informed colour/flow only; its watermarked bitmap is not shipped.

## Meteor video reference2026-11-05
User supplied https://youtu.be/vsiMkM2UG3k (AA-VFX, Shooting Stars-4K Classic Moving Backgrounds for Edits). Browser playback observed muted, with frames around0/7s and paused near39s. Motion reference: tapered luminous streaks, depth-dependent speeds/sizes and soft foreground focus. Original GPU geometry/shaders recreate those traits descending from above in the existing pink palette. No video file downloaded, embedded or altered; no reference watermark/assets used in the delivered scene.
