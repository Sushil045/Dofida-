import { z } from "zod";
import type { Registry } from "../platform/http.js";
import { project, user } from "../platform/access.js";
import { ensure } from "../platform/errors.js";
import { digest } from "../platform/crypto.js";
import { rateLimit } from "../platform/outbox.js";

const field = z.string().trim().max(400).optional();
const draftInput = z.strictObject({
  consent: z.boolean(),
  goal: field,
  audience: field,
  style: field,
  deliverables: z.array(z.enum(["listing_images", "enhanced_content", "product_video", "storefront_graphics"])).max(4).default([]),
  referenceText: z.string().max(2000).optional(),
});

function privateText(value: string | undefined) {
  return value?.replace(/[\u0000-\u001f\u007f]/g," ")
    .replace(/https?:\/\/[^\s<>]+/gi,"[link removed]")
    .replace(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi,"[email removed]")
    .replace(/\b(?:bearer\s+\S+|(?:sk|pk)-[a-z0-9_-]{12,})/gi,"[credential removed]")
    .trim() || null;
}

export function briefDraftRoutes(r: Registry) {
  r.add("POST", "/projects/:id/brief/draft-assistance", "user", draftInput, async (c, input) => {
    const actor = user(c.actor);
    const parent = await c.db.tx(actor, tx => project(tx, actor, c.params.id!, "edit"));
    if (!input.consent) return { status: "declined", manualIntake: true };
    if (!c.config.localBriefDrafting) return { status: "unavailable", manualIntake: true };
    const organizationKey = digest(c.config.secret, "brief-drafts:" + parent.client_id);
    ensure(await rateLimit(c.db, organizationKey, 20, 3600), 429, "BRIEF_DRAFT_BUDGET",
      "Draft assistance is temporarily limited. You can continue manually.");
    const draft = {
      goal: privateText(input.goal), audience: privateText(input.audience),
      style: privateText(input.style), deliverables: [...new Set(input.deliverables)],
    };
    const questions = [
      ...(!draft.goal ? ["What are you launching or improving?"] : []),
      ...(!draft.audience ? ["Who should the finished work speak to?"] : []),
      ...(!draft.deliverables.length ? ["What files or formats does your team need?"] : []),
      "Which product claims are verified and approved for use?",
    ];
    return { status: "draft", manualIntake: true, source: "client_inputs", generator: "local-template-v1",
      draft, questions, referenceProcessed: false, approvalRequired: true };
  });
}
