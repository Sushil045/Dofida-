# Dofida frontend design and customer journey

Draft for review, 20 November 2026. This extends the [frontend plan](2026-11-20-dofida-frontend-plan.md) with a proposed original direction and backend dependencies. It authorizes design discussion only.

## Research method

Source: [Olivier Larose, How Difficult Are These Web Animations?!](https://www.youtube.com/watch?v=u8YujK0jTSM). Reviewed the published chapter index and transcript. Matched named examples to studio sites or primary case studies. Unseen and Hatom were directly inspected in a desktop browser in the preceding reviews. For other sites, distinguish the video-era behavior from what the current indexed site or studio case study confirms. The video is a difficulty ranking, not evidence of conversion or the current implementation of each site. Some names in the narration could not be reliably matched.

| Reference | Observed or documented technique | What it teaches Dofida |
| --- | --- | --- |
| [Unseen Studio](https://unseen.co/) and [12:21](https://youtu.be/u8YujK0jTSM?t=741) | A perspective gallery is discussed in the video. Current desktop inspection showed a full-screen studio world, contrasting serif/sans type, visible Projects and Contact routes, and a conventional filterable work index. | One expressive composition can establish taste. Keep work and enquiry one click away. Use a readable gallery on mobile. |
| [Zentry](https://zentry.com/) and [1:41](https://youtu.be/u8YujK0jTSM?t=101) | The video identifies masking. The current site’s content uses strong headline chapters and groups products within one ecosystem. | Use a content-shaped reveal once to expose meaningful artwork. Group the offer by customer need so the visitor can skim. |
| [Webisoft studio case study](https://locomotive.ca/en/work/webisoft), [4:59](https://youtu.be/u8YujK0jTSM?t=299) and [22:17](https://youtu.be/u8YujK0jTSM?t=1337) | The video identifies stacked cards and a pixel treatment adapted to the brand. The studio shows the project objective and assets across print, 3D and screens. | Make the motion come from a real design material. Show the same product asset in context and explain decisions with examples. |
| [Exo Ape Work](https://www.exoape.com/work) and [18:23](https://youtu.be/u8YujK0jTSM?t=1103) | The video demonstrates an overlapping outgoing/incoming page transition. The current work index pairs a large visual with a short project descriptor. | Carry context from card to case study with a shared crop or simple matched fade. Page navigation, back, and deep links stay ordinary. |
| [Igloo Inc.](https://www.igloo.inc/) and [14:30](https://youtu.be/u8YujK0jTSM?t=870) | The transcript identifies a scroll-led 3D story. Current homepage returned no readable indexed body in this review. | A coherent material can tie chapters together. Apply this to the visual treatment of case studies; a 3D timeline adds little to choosing a graphics service. |
| [Hatom](https://www.hatom.com/) and [Immersive Garden's case study](https://www.behance.net/gallery/212719895/Hatom-Website?locale=en_US) | Separate reference from our desktop review. The motif continues across the entrance, hero, menu and scene changes. | Reuse a genuine Dofida design material across surfaces. Keep navigation independent of the animation. |

### Full chapter-to-decision map

| Video chapter | Proposed decision |
| --- | --- |
| 0:35 Mask split text | Optional heading reveal after the page is already readable; headings stay whole in the DOM. |
| 1:41 Masks | Strong fit for a single crop-to-final artwork reveal. |
| 3:12 Pixel shader | Defer. Product colors and lettering need to stay legible. |
| 4:59 Stacked cards | Consider a short sequence of deliverables in a case study. Keep normal document flow. |
| 6:55 3D DOM positioning | Optional depth for hero previews; use simple 2D offsets on phones. |
| 8:49 2D physics | Defer. It has no job in the purchasing journey. |
| 10:18 Videos on scroll | Use a poster and optional play on a motion case study. No scrubbed video at launch. |
| 12:21 3D perspective gallery | Use its focus on selected work. Keep the gallery readable with keyboard and touch. |
| 13:36 3D timeline | Use ordinary text and images to explain project stages. |
| 15:27 Image pixel effect | Defer; protect detail in work previews. |
| 17:10 Infinite scroll | Use a finite work index with pagination only if needed. |
| 18:23 Parallel page transition | Optional match between project thumbnail and case study cover after basic navigation works. |
| 20:50 Gradients | Use subdued lighting within original artwork. |
| 22:17 Pixel transition | Skip for launch; it does not connect to the proposed visual material. |
| 24:20 Mouse image gallery | Keep as future exploration. Featured work is clickable and visible without hover. |
| 26:02 Stairs transition | Skip for launch; use a shorter artwork-specific reveal. |
| 26:57 Fluid shader | Defer unless a specific case study benefits from it. |
| 29:30 Text scramble | Keep navigation and offer copy stable. |
| 31:06 WebGL image gallery | Defer; use responsive stills and links first. |
| 33:01 3D physics | No customer-facing role in the first release. |
| 33:47 Gooey effect | Defer; test only against a defined content purpose. |
| 35:52 Text gradient | Optional decorative treatment within artwork, with readable text contrast. |

## Proposed direction

**The product image, built in layers.** Start with a Dofida-owned ecommerce example. Use its actual product photography or rendering, typography and callouts as the visual material. On arrival the finished image is visible. A short motion pass can briefly expose a raw crop and annotation layer, then align them into the final listing image. The same project opens a case study explaining how the design made a specific feature clearer. Use original work and type, a warm neutral canvas, near-black text, and one proposed accent sampled from the chosen project. Leave colors and font names open until the actual assets are selected.

Other viable approaches are a quiet static portfolio that prioritizes fast browsing and an immersive brand film that prioritizes atmosphere. The layered product image earns its place because a shopper can see the service and its output in one screen, and the same artwork stays useful with motion disabled.

## Public experience, top to bottom

**Approved hero text motion:** Keep the bold first line, body copy, navigation and actions stationary. Let the lavender italic line settle upward 8 px over 450 ms with ease-out, visible throughout. Play at most once per session. Reduced motion shows the resting layout. Borrow contrasting typography from [Unseen](https://unseen.co/) and the line-level timing from [Olivier Larose](https://blog.olivierlarose.com/tutorials/text-mask-animation). Keep the product comparison as the primary interaction.

| Surface | Design and copy direction | Buyer action and acceptance |
| --- | --- | --- |
| Desktop header | Dofida wordmark left. Work, Services, About, Pricing visible. Client portal secondary, Start a project emphasized. Keep one compact row with a consistent alignment grid. | Tap each target immediately on load. Keep current page easy to identify. Verify keyboard order and focus. |
| Mobile header | Wordmark, project action where it fits, labeled Menu toggle. A panel lists the same routes with a clear Close control. | Verify opening and closing by touch and keyboard, Escape, focus return, and direct navigation after closing. |
| Hero copy | Draft headline: **Graphic design for products sold online.** Draft support: Listing images, campaign graphics and product visuals for ecommerce brands. Main action **Start a project**, supporting **View work**. | Visitors can explain the offer and locate both actions within five seconds in a short usability check. |
| Hero visual | One approved product image with annotations originating in the actual design. Static final artwork is the baseline. Prototype a single 600–900 ms alignment of layers, then rest. | Confirm mobile crops show the product and useful details. Motion never covers the navigation or delays calls to action. |
| Selected work | Lead with two or three cleared projects. Each card names project, deliverable, and the problem it addressed. Include an original/concept label where applicable. | Open a directly linkable case study. No fabricated outcomes. |
| Service entry points | Lead with needs such as improve a product listing, prepare a launch, or build campaign assets. Each maps to a real catalogue service and includes a starting example. | Visitor can choose a service without knowing studio terminology. |
| Process | Brief and scope, creative development, review, delivery. Use one concise sentence per step. Show the actual review process only where supported. | Helps clients understand what they supply and when they can give feedback. |
| Pricing teaser | Explain what changes a quote, including image count, formats, source assets and deadline. Show package prices only once approved from the catalogue. | Link to Pricing and retain a custom-quote route. |
| Final action and footer | Draft close: **Tell us what you’re launching.** Confirmed contact channel, route links, privacy and portal access. | Visitor can reach enquiry or the portal without returning to the top. |

### Page details

- **Work index:** Stable, shareable project URLs. Use large thumbnail, service, and short project scope. Add filters only once the published catalogue has sufficient variety. Show a clear empty state and reset.
- **Case study:** Cover, project type, studio role, challenge, design decisions, deliverables, before/final pair when licensed, and a linked relevant service. Use labeled images as the default; an optional keyboard-accessible comparison control can enhance that pair. Put factual outcomes only where supported. Close with a preselected enquiry.
- **Services index:** Organize buyer needs with matching example work. Keep decision tiles concise and use the backend catalogue as the canonical classification once wired.
- **Service detail:** List deliverables, formats, required inputs, optional additions and quote dependencies. Prefill enquiry with the service identifier. Let the visitor change the selection.
- **Pricing:** If publishable packages exist, present scope, inclusions, messaging around revisions, and clear quote or checkout behavior depending on verified readiness. If packages are unsettled, show quote factors and the enquiry route.
- **About:** Studio positioning, design approach, genuine credentials, and contact. Show studio members or credits only when cleared.
- **Enquiry:** Name, email, service, project brief. Timing and budget can be optional. Include reference links. Add file uploads only when authorized private upload and scanning behavior is verified. Show field errors, retry, and successful receipt distinctly.
- **Client portal:** Sign-in or authorized tracking entry. Project list/detail, current milestone, next action, draft previews, revision and approval actions, delivery states. Use plain language around gates. Do not reveal billing or private files to roles without access.

## Backend contract and readiness map

| Screen or step | Roadmap connection | Frontend behavior and verification |
| --- | --- | --- |
| Services and Pricing | P04 catalogue and package pricing | Resolve service IDs and publishable prices from the agreed public catalogue. If only local sample data exists, keep preview clearly labeled. Verify correct currency, unavailable packages and stale selection. |
| Work and case studies | P14 portfolio, contact and SEO | Serve only published case studies and approved public derivatives. Preview drafts in the proper authorized UI. Verify unpublished routes and assets are excluded from discovery and sitemap. |
| Enquiry and custom scope | P14 enquiry, P05 quotes, P12 guided briefs | Keep general enquiries distinct from accepted quotes/orders. Preserve values on retry, prevent duplicate submissions, validate server-side, and show success only after receipt. Map rate limiting to a friendly retry message. |
| Accounts and tracking entry | P03 access and P13 tracking | Show expired, signed-out and denied states. A tracking grant opens its own project only. Verify roles and revoked access using authenticated scenarios. |
| Quotes and orders | P05 checkout/quotes, P06 order/project lifecycle | Show pending, accepted, expired and unavailable state. Confirm price and currency server-side. Show a project only after the confirmed lifecycle step. |
| Payments and refunds | P07 payments | Show pending, confirmed, failed, or refunded based on server status. With providers paused, preview these with labeled examples. |
| Private asset upload | P12 guided briefs and media | Show progress, quarantined/scanning, safe-preview ready and failed states. Keep upload permissions and file access project-scoped. |
| Review and revision | P08 review and delivery, P13 tracking | Present approved current revisions, entitlement state and next action. Recheck access and current project state on submission. |
| Delivery and staff | P08 delivery, P10 portal and staff UI | Show released files only, protect download access, handle withdrawal/expiry, and keep archive availability explicit. Staff workflow gets its own design pass. |

Backend evidence must be reconciled against the current route inventory before implementation. The local [backend handoff](../../backend/handoff.md) records private media, release-manifest and scope-change groundwork, with provider-dependent checks and archive generation unresolved at that checkpoint. Its historical 27/29 run is a checkpoint, not a fresh test result. The public release must distinguish sample UI, locally verified features and enabled live features. Backend, provider and deployment work remains paused.

## Sequence and evidence

1. **Choose the hero asset.** Approve one owned or cleared listing-image example and its before/final assets. Confirm which transformation can be honestly shown. Produce mobile and desktop compositions using the same content.
2. **Prototype the customer route.** Build a throwaway hero and one link to a sample case study after design review. Compare still vs enhanced motion. Inspect desktop and phone screenshots, reduced motion, keyboard operation and responsiveness. The enhanced version must retain the same visible copy and actions.
3. **Design the shared system.** Next.js, React and TypeScript remain the proposed stack. Tailwind v4 is approved for shared layout and tokens. Use CSS Modules where a custom animation or editorial layout benefits. Keep tokens common. Use Design Taste for composition and critique, Impeccable for UI states and accessibility, and Hallmark for the visual identity and final polish.
4. **Ship public UI locally.** Homepage, Work/case study, Services/detail, Pricing, About and enquiry. Confirm copy, permissions and responsive media. Map preview states to the API contract without activating production providers.
5. **Verify integration per journey.** Landing to case study, case study to relevant service, service to prefilled enquiry, enquiry receipt and recovery, and authorized portal workflows separately. Run the production build and inspect keyboard, touch, focus, zoom, missing media, slow network and reduced motion.
6. **Review replacement readiness.** Check route parity, preserve existing customer workflows and honor FR01 retirement gates. Measure qualified enquiries, enquiry-completion rate, case-study-to-enquiry navigation and mobile experience once measurement and privacy policy are approved. Establish baselines before setting targets.

**Decision to make first:** Select the first approved Dofida work sample for the homepage. Its assets should drive the colors, layout and motion prototype.


## Work revision proposal

Use the existing artwork archive as the inventory. It contains 386 unique originals across 53 folders and 12 separately sourced portfolio covers. Folder names include copy variants and nested projects. Group by product and deliverable, select clean public derivatives, and verify publication permission and attribution before web use.

Open with one multi-image product story. Proposed lead: Fortune dishwasher detergent, because the manifest records both infographics and A+ work. Show one strong cover with two or three supporting frames for different deliverables. Follow it with an editorial sequence of collections and a compact in-page jump list. Candidate groups are Listing images and infographics, A+ content, and Banners and storefront graphics. Use project labels and tall/wide crops according to the original artwork. Start with 9–12 cleared project groups, then expose more via a plain link or an explicit load-more action. Use optimized derivatives, real aspect ratios and lazy loading below the opening artwork.

Candidate project groups for review: Fortune detergent, Great Hornbill Moringa, DeMezcla, Tezron, Zuvaydi, Aaurash and Brahm Aura. Each project entry should show a cover, deliverable, project title, and an openable set of full compositions. Add process notes only where backed by information. Keep attribution and publishable assets tied to the P14 public portfolio plan. Use native reading order, keyboard controls and no mandatory drag. Preserve the no-filter decision.

References: [Unseen](https://unseen.co/projects/) for generous image scale, [Exo Ape](https://www.exoape.com/work) for rhythm through a larger collection, and [AMZEXACT](https://amzexact.com/portfolio/) for grouping ecommerce work by deliverable and opening artwork at readable size.