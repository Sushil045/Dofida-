# Dofida website fixes master prompt

Fix the customer-facing problems found in the 2026-12-07 review of the public site and portal. Work in `C:/sushil-p-portfolio`. Read `AGENTS.md`, `progress.md` and `plan.md` first. The tree has uncommitted work (Better Auth migration, migrations 036–037, enquiry and brief changes): do not revert, reformat or commit it unless the owner asks. This prompt overlaps stages 1 and 4 of `dofida-customer-journey-and-motion-master-prompt.md`; where they cover the same thing, extend that work instead of duplicating it.

## Rules

- Never invent facts. Contact details, client names, testimonials, numbers, prices and the service list come from the owner. Where one is missing, stop at that stage, list what is needed, and continue with the next stage.
- Real client work comes before studio concepts. Label concepts as concepts.
- No deployment, live payments, provider activation or hosted migrations without separate approval.
- Keep the current homepage design (before/after slider hero), chosen by the owner on 2026-12-07. Make it stronger, don't replace it.
- Verify each stage in a browser at 1440px and 375px: no console errors, no horizontal overflow, keyboard reachable, all internal links HTTP 200. Run `npm test` in `apps/web` and a production `next build`. Record actual results in `progress.md`.

## Owner inputs needed

1. Public email, WhatsApp number and response time.
2. Which services to keep (recommended: listing images, A+ Content, posters and banners, ad creatives, product video and animation).
3. Confirmed prices and pack prices, as round numbers.
4. Clients whose names or logos may be shown, two or three testimonials with permission, and any true numbers (for example, listings designed).
5. The best 6–8 portfolio projects to feature, with the deliverables for each.

## Stages, in order

1. **Never leave a customer stuck.** On `/contact`, in the footer and on the `/start` review step, show the owner's email and WhatsApp. When online enquiries are unavailable, replace "Online enquiries are currently unavailable" with a working fallback: "Email this brief" (a `mailto:` with the brief text and a short subject) and "Message us on WhatsApp" (a `wa.me` link with a short summary). Keep the brief download. Remove "Contact details are being prepared." Done when every path ends in a way to reach the studio, with the API both up and down.

2. **Make prices consistent.** Use one source (`apps/web/app/blueprint/pricing/rates`) for Pricing, the homepage, Services and the brief builder. Each brief line shows the same "From" price the customer saw when adding it, plus a "From" total for standard items. Keep "Final price confirmed in your proposal." Use "Pricing on request" only for custom items. Replace odd computed pack prices ($179.40, $449.40) with the owner's round prices. Done when no screen contradicts another.

3. **Focus the services.** Cut Services, Pricing and the brief builder down to the owner's chosen list. Move or remove store setup, logistics (3PL), inventory, paid ads management, support infrastructure and returns. If the owner keeps some, group them under one short "Also available on request" line. Keep the catalog-coverage tests valid by updating them to the new list. Done when a first-time visitor sees one clear studio offer.

4. **Lead with real work.** Use real client work for the homepage hero slider and Selected work, with clear, specific titles ("Fortune dishwasher detergent: listing images and A+ Content", not "A clearer story."). Give the 6–8 featured projects their own pages on the site, using the existing work detail pattern, with the brief, the deliverables and the images. Keep the other projects as a compact grid linking to Behance. Move Soft Form, A clearer story and Kinetic form into a labeled "Studio concepts" section, and stop reusing the Soft Form bottle in the hero, service explorer and example delivery once real images exist. Done when the homepage shows at least four real projects and every featured project opens on the site.

5. **Add proof.** Add a slim row of permitted client names or logos under the hero, and two or three testimonials near the closing call to action. Add true numbers only. Done when every claim traces to an owner-supplied source.

6. **Make About about the founder.** Keep the founder section, photo and LinkedIn link. Add why the designer started Dofida and how she works, with the owner's words. Replace the repeated process and payment sections with one line linking to Process and Pricing. Done when About has no section that duplicates another page.

7. **Simplify the brief builder.** Keep the six category chips, but show the most common services first. After the first service, offer "Add another service" and a clear "Review brief" button. Show a running "From" total in the summary panel. Label "Custom scope" only when a custom item is present. Done when a customer goes from `/start` to a reviewed brief in under a minute with one service.

8. **Clean up the example portal.** Give every button an accessible name (several are unnamed). Use one accent colour for the active tab, not four pastels. Keep review, request changes, meeting and payment as they are. Done when a screen reader lists every control by name.

9. **Clean public URLs for launch.** Move Work, Services, About and Pricing from `/blueprint/*` to `/work`, `/services`, `/about` and `/pricing`, with permanent redirects from the old paths. Remove `noindex` from those public pages only; keep `/live`, private APIs and `/blueprint/orbit` excluded. Update the sitemap, canonical links, header, footer and every internal link. Make sure footer pages (`/process`, `/contact`, legal pages) use the same header and styling. Done when the sitemap lists only public pages and every internal link returns 200 without a redirect.

10. **Finish the security headers.** Add a Content-Security-Policy `script-src` using per-request nonces (Next.js middleware), covering the inline navigation script and JSON-LD. Allow only the origins the site really uses, such as Supabase and the payment providers when they're enabled. Start in `Content-Security-Policy-Report-Only`, check every page for violations, then enforce. Done when the homepage, `/start`, `/live` and a work page load with an enforced policy and no console violations.

## Handoff

Update `progress.md` with each stage's status, files changed, checks run and their actual results, the owner inputs still missing, and the exact next action. Do not mark a stage done without its check.
