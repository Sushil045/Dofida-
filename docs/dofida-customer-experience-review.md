# Dofida customer experience review

26 November 2026 · Local development preview · Proposed changes for review

## Buying a project

| Priority and surface | Observation | Proposed change and acceptance check |
| --- | --- | --- |
| First · Contact and package enquiries | Both priced bundles send the buyer to Contact. Contact says details are being prepared and offers a downloadable brief. A buyer can know exactly what they want and still lack a way to reach the studio. | Carry the selected bundle, quantity and advertised price into Start. Provide an approved enquiry channel. Test from the five-image pack through to a studio-received enquiry and a customer confirmation. A downloaded draft must never claim receipt. |
| First · Start a project | The generic entry begins with Custom quote and a main listing image. Buyers seeking motion or web work inherit an unrelated first item. | On generic entry let the buyer choose their first service. On service or package entry preserve their selection. Keep quantities, multiple services and preferred deadline editable. Verify both package types, removal, review, return to edits and downloaded contents. |
| Next · Pricing | Category jumps and per-unit scopes are helpful. The homepage asks visitors to explore pricing before showing any indicative cost. | Put one existing starting price beside its relevant homepage service. Use the same price source as the brief. Keep proposal, deposit and balance terms accessible before handoff. |
| Next · Services and detail pages | The overview covers creative services, while Pricing also offers operations and growth. The listing detail explains required inputs and deliverables. | Use matching category names across Services, Pricing and Start. Pair each core creative service with a relevant portfolio example and a preselected brief action. Check every service key against its resulting brief. |

## Presentation and controls

| Surface | Observation | Proposed change and acceptance check |
| --- | --- | --- |
| Homepage hero | The bottle comparison communicates the value of design immediately. The implementation supports a range input and three presets. It has no pointer-move handler for the previously requested hover interaction. | Keep the artwork. Implement mouse-follow inside the image while preserving touch scrolling, deliberate touch dragging, keyboard arrows and presets. Verify the divider stops following outside the image. |
| Featured work and homepage selectors | Selecting Kinetic form changed the featured heading. Selecting Build a campaign updated its goal panel while the format selector still showed Listing image. Selecting the campaign sample changed the active file. | Make the relationship between goal and example clear. If they are paired, select the relevant example when the goal changes. Replace the default repeated Soft Form feature with a portfolio set such as Fortune. |
| Buttons and navigation | The narrow Menu expanded and its Pricing label opened the page. Section expansion is a separate action. Desktop source implements hover, direct links and Escape. The featured concept selector uses an outbound-looking arrow even though it changes content in place. | Keep page labels clickable. Reserve link styling for navigation and use a clear selected state for in-place controls. Verify all four dropdowns by mouse, keyboard and touch, Escape focus return, browser Back and each anchor's visible heading. |
| Work and project galleries | Collection jumps expose a substantial archive. Fortune opens an artwork set with links to individual image files. Several accessible labels identify artwork by number alone. | Use descriptive captions for significant pieces. Provide previous/next and a return-to-collection path that preserves browsing position. Keep external Behance destinations clearly labeled. |
| About and Process | About names the founder and gives relevant experience. The homepage and Process page use different labels for the project stages. | Link the founder's experience to a specific credited project. Align the stage names across Home, Process and the portal so the client recognizes the same workflow after purchase. |

## Returning clients

| Surface | Observation | Proposed change and acceptance check |
| --- | --- | --- |
| Portal entry | The local preview shows credential fields and Track project before the sign-in availability notice. | Put preview status first and promote the example project in this environment. Test live sign-in, incorrect credentials and recovery separately in a configured environment. |
| Overview and artwork review | The example shows completed and remaining images. Review code supports numbered marks, direct notes and version confirmation. A blank note on any image can disable submission even though only the active image's marks are displayed. | Identify the image and mark needing attention and let the client jump to it. Verify switching images, deleting a mark, text-only feedback and approval scope. |
| Meetings | Request meeting opened date, time and discussion fields. | Verify the time zone is visible before sending and repeated in the confirmation. Test across two time zones and cover past dates and a failed request. |
| Payment and delivery | The example Payment tab shows the balance. Its simulation immediately exposes download previews, while the copy describes payment verification and studio release as separate events. | Demonstrate outstanding, paid awaiting release, and released states. Verify production file access independently for each state before launch. |
| Privacy, Terms, Refunds and Accessibility | These pages explain project handling and direct customers to contact the studio for help. The current Contact destination has no usable contact details. | Connect help links to the approved contact channel and verify them from each footer page. Recheck policy copy against the actual live workflow when enabled. |

## Verification boundaries and sequence

Live inspection covered Home, Work, Fortune, Services, listing images, About, Pricing, Start, portal entry and example, Contact, Process and all four policy pages. Selected homepage controls, compact navigation and example portal sections were exercised. Header, comparison and example review/payment behavior were also inspected in source. A template sample does not verify every portfolio item or service.

1. Close the package-to-enquiry gap and verify receipt with a configured studio destination.
2. Improve the homepage selections, responsive navigation and first step of the brief.
3. Verify review, meeting, payment and release states against the configured backend.
4. Before release, run real-phone touch, keyboard-only, reduced-motion and production performance checks, plus a route and asset sweep. These remain verification tasks. No live credentials, payments, external enquiries or client files were used in this review.
