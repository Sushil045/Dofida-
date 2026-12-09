import { z } from "zod";
import { digest } from "../platform/crypto.js";
import { ensure } from "../platform/errors.js";
import type { Context, Registry } from "../platform/http.js";
import { rateLimit } from "../platform/outbox.js";
import { empty } from "./catalog.js";
import { idempotentReplay, once } from "../platform/idempotency.js";

export const enquiryFields = {
  email: z.string().trim().max(254).pipe(z.email()).transform(value => value.toLowerCase()),
  message: z.string().trim().min(10).max(3000),
};

export async function acceptEnquiry(
  c: Context,
  input: { email: string; message: string; requestId?: string },
  kind: "contact" | "quote",
) {
  const limit = async (type: "ip" | "email", value: string, max: number, seconds: number) => {
    const key = digest(c.config.secret, `enquiry:${type}:${value}`);
    if (!(await rateLimit(c.db, key, max, seconds))) {
      c.res.setHeader("Retry-After", String(seconds));
      ensure(false, 429, "ENQUIRY_RATE_LIMITED", "Too many inquiries. Please try again later.");
    }
  };
  const actor = digest(c.config.secret, `enquiry:${input.email}`);
  const request = { message: input.message };
  const operation = `enquiry:${kind}`;
  if (input.requestId) {
    const found = await c.db.tx(undefined, tx =>
      idempotentReplay<{ accepted: boolean }>(tx, c.config.secret, actor, operation, input.requestId, request));
    if (found) return found;
  }
  await limit("ip", c.req.ip ?? "unknown", 15, 3600);
  await limit("email", input.email, 3, 1800);
  return c.db.tx(undefined, async tx => {
    const insert = async () => {
      await tx.query("INSERT INTO studio.enquiries(kind,email,body) VALUES($1,$2,$3)",
        [kind, input.email, input.message]);
      return { accepted: true };
    };
    return input.requestId ? once(tx, c.config.secret, actor, operation, input.requestId, request, insert) : insert();
  });
}

export function enquiryRoutes(r: Registry) {
  r.add("GET", "/contact", "public", empty, async () => ({ country: "India" }));
  const requestFields = {
    email: enquiryFields.email,
    website: z.literal("").optional(),
    requestId: z.uuid().optional(),
  };
  r.add("POST", "/enquiries", "public", z.union([
    z.strictObject({ ...requestFields, message: enquiryFields.message }),
    z.strictObject({ ...requestFields, brief: z.string().trim().min(10).max(40_000) }),
  ]), (c, input) => "brief" in input
    ? acceptEnquiry(c, { email: input.email, message: input.brief, requestId: input.requestId }, "quote")
    : acceptEnquiry(c, input, "contact"));
}
