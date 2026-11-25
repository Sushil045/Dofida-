# Dofida butterfly assistant

20 November 2026. Proposed implementation plan.

## Experience

On Home, one small blush butterfly settles after the opening swarm. It rests near the bottom edge and occasionally flutters. Keep its resting position clear of the mobile menu, hero controls and contact actions. Give the butterfly a generous invisible hit area, a visible keyboard focus ring, and the accessible name **Talk to Dofida**. With reduced motion, show it already perched. Home also shows the perched butterfly when the intro is skipped, has already played, or fails to load.

Tapping the butterfly opens a compact assistant panel with **What can I help you find or plan?** and a text field, a **Speak** action, and three starter prompts for browsing work, exploring services, or planning a project. Use a bottom sheet on narrow screens. Keep typing available throughout. Provide immediate listening feedback, a stop control, an editable transcript, and a clear recovery path when speech is unavailable.

| Visitor request | Result |
|---|---|
| “Show me Amazon listing designs.” | Offer **View listing designs** at `/blueprint/work#listing`. |
| “Do you make A+ content?” | Offer the A+ service at `/services/a-plus` and optionally show an example at `/blueprint/work#aplus`. |
| “How much does it cost?” | Offer `/blueprint/pricing`. Ask about deliverables if the visitor wants to scope a quote. |
| “Help me plan a product launch.” | Collect the product, sales channel, deliverables, and deadline one question at a time. Show an editable summary and open `/start` with the confirmed answers. |
| “Where’s my project?” | Open `/live` through the existing sign-in flow. |

Use a clearly labeled destination action after the first interpretation, including for speech. For example, the panel shows **View listing designs** while the visitor can still correct “listing images” to “A+ content.” This avoids an unexpected page change after a partial or misheard transcript.

## Phase 1 · Living launcher and typed navigation

1. Add `ButterflyAssistant.tsx` and a scoped CSS module under `apps/web/app/blueprint`. Mount it in the Blueprint layout for the public preview routes. Add host route exclusions so it stays out of the Orbit preview and any layouts where it would cover a primary action.
2. Add a completion signal from `OpeningIntro.tsx` for play, skip, and bypass. Keep it idempotent so the replay button never mounts a second assistant. Animate a small perching motion on first entry and quiet wing movement only while idle. Hide motion during reduced motion, when the tab is inactive, and while the panel is open.
3. Add a fixed destination registry and typed intent matcher under the Blueprint folder. Confirm IDs against `WorkCollection.tsx` and use the existing service catalog and public route definitions. Return a destination ID or a clarification. Resolve route URLs from the registry.
4. Verify keyboard activation, focus return and Escape, desktop and 360 px layouts, first load and replay, reduced motion, and typed routing to Work, Services, Pricing, Start and Live.

## Phase 2 · Voice input

1. Add speech input behind a client-only adapter. Prototype with browser speech support and retain text as the fallback. Verify actual device coverage before choosing whether a managed transcription endpoint is needed.
2. Start listening only from the explicit **Speak** action. Show the listening state, stop when the panel closes or the visitor navigates, and keep edit/send controls available. Use the same intent routing for typed and spoken text.
3. Test microphone allow, deny, unsupported browser, no speech, cancellation, and repeat attempts on iOS Safari, Android Chrome and desktop. Treat speech text as ephemeral and document whether the chosen recognizer sends audio to a provider before public rollout.

## Phase 3 · Project planning and intake

1. Define a small brief with optional product, channel, deliverables, and deadline fields. Ask for the missing field that best determines the next step. Keep everything editable.
2. Hand the brief to `/start` using a short-lived, same-tab draft. Read and validate it in the existing public route at `apps/web/app/[page]/page.tsx` or in the intake component it renders, based on where the form owns state. Preserve inputs the visitor has already entered. Keep project description and transcripts out of URLs.
3. Keep submission in the existing intake flow. Review how it uses `apps/web/app/api/enquiries/route.ts` before wiring the handoff. The visitor reviews and submits the form. The assistant uses the public portal entry at `apps/web/app/live/page.tsx` and does not need access to client records.
4. Verify that edited drafts reach the right fields, normal intake works with no draft, expired drafts are cleared, and an assistant action cannot submit an enquiry.

## Phase 4 · Advanced understanding

The first typed release establishes the UI and dependable routes. The advanced release adds a hybrid interpreter for incomplete sentences, misspellings, mixed language, corrections and compound requests. Use a curated vocabulary of Dofida service names, aliases, common mishearings and marketplace terms first. Use a server-side language interpreter for uncertain or multi-turn requests. Ground it in the current public catalogue, published process and pricing information, and approved destinations. The earlier typed flow remains available during network errors.

### Interpretation and conversation rules

1. Keep the original transcript visible and editable. Normalize punctuation, common abbreviations, spaced-out terms such as “A plus,” and marketplace names for matching. Apply bounded fuzzy matching only to known catalogue terms. Keep the visitor's product names, brands, numbers, currencies and dates as spoken until confirmed.
2. Keep speech drafts separate from submitted turns. Show interim words as the visitor speaks. A pause alone never navigates or updates the brief. When a short finalized fragment clearly identifies a service, offer a destination. If it ends on an unfinished thought such as “I need someone to…”, keep the partial text and offer **Continue speaking** and **Edit text**. Keep both segments in order when recording resumes.
3. Resolve intent and completeness independently. A clear intent with enough information yields an answer and destination. A likely intent with an ambiguous target yields one specific question or two choices. With no reliable target, ask what the visitor wants to accomplish and show relevant starter options.
4. Carry the active topic, selected service, unresolved question, and draft fields across turns in the current conversation. Apply corrections to the intended field, including explicit negation, and read back high-impact details such as quantities and deadlines. Preserve completed brief fields through a side question about pricing or work.
5. Expose a short answer and the appropriate next action. Give ordered options for compound requests. Never send a visitor to a route from interim speech. Use the confirmed public destination registry and preserve the user's work when they select a destination.
6. Track language preference when the visitor requests one. Test English and Hinglish with typed and spoken input before claiming support. Pick the recognition locale explicitly when the visitor changes it. Capture code-switching in the evaluation corpus and show the text fallback when voice recognition cannot resolve it.
7. For human support, show the existing contact route and optionally prepare a short summary for the visitor to copy. Disclose what is public and what requires sign-in. Route private status, invoice, file and billing questions to the existing portal or contact flow.

### Conversation and acceptance matrix

Use every row as a regression case. For voice cases, test actual microphone recordings in addition to transcripts. Add examples of every item in the public service catalogue, including exact names, common misspellings and natural phrases, as the catalogue changes.

| Situation | Example input or exchange | Expected response or action |
|---|---|---|
| Clear navigation | “Take me to work.” | Offer **View Work**. |
| Direct subsection | “Show real listing designs.” | Offer **Listing images & infographics** on Work. |
| Misspelled service | “amazn listng desgin” | Resolve Amazon listing design and offer the relevant service or example, based on what was asked. |
| Phonetic transcription | “a plus con tent” | Resolve A+ content. |
| Partial but useful | “Amazon images…” | Ask **See examples** or **Plan listing images**. |
| Half a sentence | “I need someone to…” | Keep the unfinished text and invite the visitor to continue. |
| Speech resumes | “I need…” then “photos for five products.” | Combine both segments into one draft turn. Ask which kind of photos if needed. |
| Single word | “Pricing.” | Offer pricing. |
| Ambiguous single word | “Store.” | Ask **Amazon storefront** or **Ecommerce website**. |
| Ambiguous category | “I need a video.” | Ask whether they want a product demo, a product film, or campaign video. Only present available categories. |
| Typo with close alternatives | “see list or catlog wrk” | Offer listing work and ask whether they mean catalogue work if the target is still unclear. |
| Negation and correction | “Amazon A+ … no, Shopify banner.” | Drop A+ from this request and switch to the relevant banner or campaign option. |
| Context reference | “Show posters.” → “Do you do those for a launch?” | Interpret “those” as posters and answer from the catalogue. |
| Count correction | “Six images. Actually, make it eight.” | Update only the image count and show eight in the brief. |
| Deadline correction | “Next Friday, sorry, the Friday after that.” | Ask for or display the exact date for confirmation. |
| Pause and filler | “Um… for my soap, uh, Amazon.” | Capture product and channel. Ask what deliverables they need. |
| Hinglish | “Amazon ke liye listing images chahiye.” | Recognize listing-image intent. Continue in the visitor's preferred supported language. |
| Product visuals | “I have renders, can you make listing graphics?” | Capture existing assets and offer the listing-image service. |
| Motion | “Show how the lid opens in 3D.” | Offer the relevant film or motion category and ask about available product references. |
| Listings and catalogues | “We have 20 SKUs to put online.” | Offer listing or catalogue support, and ask where the products will be sold. |
| Stores and websites | “I need somewhere to sell my products.” | Ask which platform or storefront they have in mind. |
| Marketing and growth | “Need creative for paid ads.” | Offer the relevant campaign service and ask about the channel or formats. |
| Commerce operations | “Can you help with the workflow after an order?” | Route to commerce operations and explain available scope from the catalogue. |
| Several deliverables | “A+ content, six listing images, and a short product film.” | Capture three items in one brief and confirm the image count. |
| Several actions | “Show examples, then help me get a quote.” | Offer examples and preserve an action to continue the quote journey. |
| Unsure what to buy | “I’m launching a new shampoo. Where do I start?” | Ask for marketplace and launch goal, then suggest a small, relevant scope. |
| Full brief in one turn | “Shopify launch for a bottle, four ads, and a demo by December 12.” | Extract the fields; display an editable summary and confirm ambiguous date/year details. |
| Assets and formats | “Can I send photos? What files do I get?” | Answer from the approved intake and delivery information and link to the appropriate process or service. |
| Budget | “About ₹30k, can you do this?” | Record approximate budget and currency if the visitor wants; explain quote inputs and offer intake. Avoid inventing a price. |
| Urgency | “Can I get it tomorrow?” | Capture the requested date and offer contact or a brief. Avoid promising availability. |
| Side question | Mid-brief: “What’s A+ content?” | Answer, keep the draft, and return to the current brief question. |
| Redo or reset | “Forget the last thing” or “Start over.” | Remove the last change or clear the conversation as requested. Confirm if the scope is ambiguous. |
| Human handoff | “Can I talk to a person?” | Offer **Contact Dofida** and an optional copyable summary. |
| Portal access | “Where are my files?” | Offer the sign-in route for Client Portal. |
| Private or account action | “Send my invoice to a new address.” | Route to the portal or human support. Keep the request out of public navigation actions. |
| Unsupported service | “Can you ship my stock?” | Check the catalogue, explain the available scope, and offer contact for exceptions. |
| Out of scope | “Book a flight.” | Briefly explain what the Dofida assistant handles and offer a relevant route. |
| Empty, noise, or denied microphone | Silence, background audio, or rejected permission | Show **Try again** and **Type instead**. No navigation. |
| Timeout or unavailable interpreter | Service fails mid-brief | Preserve the typed draft and offer retry and curated links. |

### Integration and verification

- Add a narrow turn contract containing the final text, active topic, confirmed draft fields and the last question. Return a public reply, validated destination IDs, a single clarification, or proposed field changes. Keep transcript and brief values out of URLs and routine logs.
- The server-side interpreter sees only public catalogue facts and the context needed for the turn. Application code owns route resolution, auth, enquiry submission and the application of validated draft updates. Cap request size and time, and discard stale responses when the visitor cancels, edits, or starts a new turn.
- Build a fixture suite covering catalogue coverage, typo recovery, mixed language, false matches, half-spoken turns, corrected numbers and dates, interruptions, project handoff, permission failure and endpoint failure. Check destination accuracy and correct clarification separately so a plausible guess cannot count as a pass.
- Release gates proposed for the advanced version: at least 95% correct routing on unambiguous evaluation fixtures, 100% of unfinished or ambiguous fixtures avoiding premature navigation, 100% of portal and submission fixtures retaining existing access and review steps. Measure typed and voice success separately and test on real phones with pauses and background noise.

## Release gate

Test the full journey on a real phone and desktop, including artwork overlap, scroll and keyboard behavior, reduced motion, arrival at the correct headings, and assistant recovery when speech fails. Compare homepage loading and intro playback before and after the assistant is mounted. The first release should ship the living butterfly and reliable typed navigation as a self-contained increment. Voice and planning can follow independently after they pass their own checks.
