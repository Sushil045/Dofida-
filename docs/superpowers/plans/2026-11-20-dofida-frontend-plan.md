# Dofida frontend plan

**Status:** Draft for review, 20 November 2026. Planning only.

**Goal:** Help ecommerce teams understand Dofida's creative services, assess relevant work, and send a useful project brief. Give returning clients a clear entry to their workspace.

**Scope:** Start the experience design from the audience, offer, and content. Treat the current preview as outside the design brief. Use the existing application only later to inventory routes and contracts that a replacement must support. Public site and enquiry come first. Authenticated screens get a separate design pass. Payments, backend changes, provider activation, and deployment require separate scope.

## 1. Audience and site priorities

| Visitor | Question | Frontend response |
| --- | --- | --- |
| Ecommerce founder | Can this studio make my products easier to understand? | Show recognizable product deliverables and an example early. |
| Brand or marketplace manager | Can they handle the assets I need for this launch or listing? | Explain deliverables, required inputs, and how scope is quoted. |
| Returning client | Where is my project? | Keep Client portal accessible from navigation and footer. |

**Proposed action hierarchy:** Start a project for visitors with a brief, View work for visitors evaluating the studio, Client portal for existing clients. Confirm this before setting the homepage layout.

**Approaches for review:** A work-led homepage puts a strong project immediately after the introduction and suits a deep, cleared portfolio. A service-led homepage puts buyer needs and deliverables first and can work with a thinner portfolio. Recommend work-led if there are at least two compelling, publishable projects with enough context for case studies. Otherwise lead with services and use an approved example where it answers a buyer question.

## 2. Sitemap and content

| Page | First screen | Main content | Next action |
| --- | --- | --- | --- |
| Home | What Dofida makes, who it's for, primary action, one strong visual | Selected work, core service categories, how a brief becomes deliverables, enquiry | Start a project or view a case study |
| Work | A representative project and an index of available work | Projects with a clear title, project type and deliverable. Add filters only if the inventory warrants them | Open a case study |
| Case study | Lead visual, project context and Dofida's role | Brief, constraints, creative decisions, images or motion, deliverables, approved outcome if available | See relevant service or start a similar project |
| Services | The problems Dofida helps solve | Group by customer need. Candidate groups include listing imagery, campaign creative, product rendering, and motion. Confirm catalogue and boundaries | Open service or start a brief |
| Service detail | Deliverable and who it's for | Examples, what the client supplies, typical outputs, optional additions, scope dependencies and relevant FAQs | Start a project with service preselected |
| About | Studio positioning and creative approach | Studio story, roles, process, and available credentials the team approves | View work or start a project |
| Pricing | How quotes are scoped | Explain quote inputs and any real packages once agreed. Publish timelines and prices only when confirmed | Request a quote |
| Start a project | A short explanation of what to send | Brief form, input guidance, validation, submission states, confirmation and a contact fallback once approved | Submit brief |
| Client portal | Clear sign-in entry | Separate workstream for sign-in, project list, project detail, review and delivery states | Open assigned project |
| Footer and utility | Present across public pages | Core links, confirmed contact details, privacy link, and useful 404 recovery | Return to Home or explore Services and Work |

### Homepage sequence

**Header planning:** The homepage opening is open for a new direction.

1. **Header.** Wordmark returns home. Link to Services, Work, About and Pricing. Keep a clear project action and a secondary portal entry. On narrow screens use a labeled disclosure and verify keyboard closing and focus restoration.
2. **Hero.** One sentence describing the offer and who benefits, one main CTA, and one asset that shows the product of the work. Use a thumbnail or still that carries the message on its own if the approved hero asset is motion.
3. **Selected work.** Lead with a useful example such as a product image set that demonstrates how lighting, hierarchy and detail make features understandable. Caption what the visitor is looking at. Link through to the full case study.
4. **Services.** Use buyer-facing categories with a short description and one credible deliverable each. Connect each category to relevant work where available.
5. **How projects run.** Explain brief, scope agreement, creative review, and delivery in plain language. Confirm how revisions and approvals work before writing the copy.
6. **Closing CTA and footer.** Set the expectation for what happens after enquiry. Repeat the project action and keep contact and portal entry discoverable.

## 3. Content and assets before layout

- For each portfolio candidate, collect the original file, crop alternatives, publish permission, client or concept label, deliverables, attribution, and any outcome evidence. Choose lead images that work both wide and tall.
- For each service, confirm audience, inputs, outputs, supported formats, scope exclusions, and link to at least one relevant example where possible.
- Establish a copy deck covering positioning, section claims, service names, project captions, calls to action and form feedback. Each claim gets a source or approval.
- Gather and approve a wordmark, display and reading type, brand palette, contact channel, pricing policy, and policy copy. Use labeled concept work where publication of client work is unavailable.

## 4. Visual system and interaction

**Confirmed styling stack:** Use Tailwind CSS v4 for shared components, semantic theme tokens, and responsive layout utilities on the new frontend. Keep CSS Modules available for bespoke editorial layouts, keyframes, and other styles that read better in a stylesheet. Reuse the same CSS custom properties in both. Verify that Tailwind base styles affect only the new frontend when implementing the integration.

- Compare two homepage wireframes with identical copy and assets. Review the first screen, the route to enquiry, and reading order on mobile before choosing a composition.
- Build a shared vocabulary for color roles, heading/body type, container widths, spacing, image ratios, buttons, link states, and forms. Set a compact mobile scale and allow headlines to wrap naturally. Use Tailwind for shared styles and responsive layout.
- Use portfolio artwork for visual variety. Plan an image treatment for product details, complete listing compositions, and full-width campaign work. Keep type and asset crops legible at phone widths.
- Start with still layouts. Add motion only where it illustrates work, confirms an interaction, or clarifies a transition. Define pause, reduced-motion and failed-media behavior before using motion in a primary section.
- Define default, hover, keyboard focus, active and disabled states for shared controls. Include loading, empty, failure and retry states for data-driven views.

## 5. Enquiry flow

1. Enter from Home, Pricing, a service, or a case study. A relevant service can be preselected and editable.
2. Collect contact name, email, service or project type, and a brief. Decide whether deadline, budget range, and reference links should be optional. Confirm handling and limits before offering uploads.
3. Show inline, accessible errors and keep entered values if validation or delivery fails. Prevent double submission while a request is pending.
4. Show confirmation only after a successful response. Specify the next contact step once the business process is confirmed. When the actual submission channel is pending, preview the UI with an explicit demo state.
5. Verify the journey on keyboard, touch and narrow screens with both success and failure paths. Keep public enquiry independent of client sign-in.

## 6. Delivery sequence and acceptance

| Stage | Deliverable | Ready to move on when |
| --- | --- | --- |
| A. Brief and inventory | Audience, primary action, service list, publishable work, owner decisions | Core claims and asset permissions are confirmed, and content gaps are recorded |
| B. Information architecture | Sitemap, page outlines, visitor flows, old-route inventory for parity | Every page has a job, content owner, and next action. Missing routes and workflow dependencies are visible |
| C. Wireframes | Home, Work index and detail, Services index and detail, Pricing, About, enquiry | Desktop and mobile layouts reviewed with actual content samples. Primary journeys can be walked end to end |
| D. Visual system | One approved visual direction, core tokens, components and states | Header, hero, case study and form share a coherent system with working focus and readable contrast |
| E. Public frontend | Shared shell, pages, case studies and enquiry UI | Public pages, existing relevant contracts and links, and agreed form states pass build and browser checks |
| F. Portal frontend | Separate sign-in, project list/detail, review and delivery design | Existing auth and project boundaries respected. Authorized flows and loading, empty, expired and denied states verified |
| G. Replacement review | Route and workflow parity record, QA results, release decision | Replacement meets agreed acceptance. Retire previous frontend only after approval and verify affected routes afterward |

**Browser checks:** Review at 360, 390, 768, 1024 and 1440 CSS pixels with real content. Check navigation and form flow using keyboard and touch, visible focus, headings and landmarks, labeled fields and announced errors, reduced motion, readable contrast, no horizontal overflow, and graceful handling of missing images. Review image sizes and loading behavior with a mobile throttle. Check page titles, descriptions, social previews and indexability before release.

**Owners to confirm:** Homepage route to enquiry, publishable case studies, catalogue and quote policy, approved contact details and response expectations. Once those are settled, translate each approved stage into file-level implementation tasks.

**Progress accounting:** This draft adds no acceptance steps. Existing baseline remains 28/88 (31.8%).
