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

type DraftInput = z.infer<typeof draftInput>;
export type DraftSuggestion = { goal?: string | null; audience?: string | null; style?: string | null; deliverables?: string[] };
// Claim-like tokens: numbers, percentages, rankings and absolute or regulated wording.
const claimPattern = /\b\d[\d,.]*\s*%?|#\s*1\b|\b(?:best|guarantee[ds]?|clinically|certified|proven|award[- ]winning|no\.?\s*1|cures?|fda|organic|dermatologist)\b/gi;

// F22: model output is untrusted. Keep only what the client supplied; turn unsupported claims into questions.
export function groundDraft(input: DraftInput, suggestion: DraftSuggestion) {
  const source = [input.goal, input.audience, input.style].filter(Boolean).join(" ").toLowerCase();
  const unverified = new Set<string>();
  const ground = (value: string | null | undefined, clientValue: string | undefined) => {
    if (!clientValue?.trim()) return null; // never invent a field the client left empty
    const text = privateText(value?.slice(0, 400)) ?? privateText(clientValue);
    return text?.replace(claimPattern, (claim) => {
      if (source.includes(claim.toLowerCase().trim())) return claim;
      unverified.add(claim.trim());
      return "[claim needs confirmation]";
    }).replace(/\s+/g, " ").trim() || null;
  };
  const chosen = new Set(input.deliverables);
  const draft = {
    goal: ground(suggestion.goal, input.goal),
    audience: ground(suggestion.audience, input.audience),
    style: ground(suggestion.style, input.style),
    deliverables: [...new Set((suggestion.deliverables ?? input.deliverables).filter((d) => chosen.has(d as DraftInput["deliverables"][number])))],
  };
  return { draft, unverifiedClaims: [...unverified] };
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
    const { draft, unverifiedClaims } = groundDraft(input, input);
    const questions = [
      ...(!draft.goal ? ["What are you launching or improving?"] : []),
      ...(!draft.audience ? ["Who should the finished work speak to?"] : []),
      ...(!draft.deliverables.length ? ["What files or formats does your team need?"] : []),
      ...unverifiedClaims.map((claim) => `Can you confirm "${claim}" is verified and approved for use?`),
      "Which product claims are verified and approved for use?",
    ];
    return { status: "draft", manualIntake: true, source: "client_inputs", generator: "local-template-v1",
      draft, questions, referenceProcessed: false, approvalRequired: true };
  });
}
