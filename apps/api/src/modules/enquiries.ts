import { z } from "zod";
import { digest } from "../platform/crypto.js";
import { ensure } from "../platform/errors.js";
import type { Context, Registry } from "../platform/http.js";
import { rateLimit } from "../platform/outbox.js";
import { empty } from "./catalog.js";

export const enquiryFields = {
  email: z.string().trim().max(254).pipe(z.email()).transform(value => value.toLowerCase()),
  message: z.string().trim().min(10).max(3000),
};

export async function acceptEnquiry(
  c: Context,
  input: { email: string; message: string },
  kind: "contact" | "quote",
) {
  const limit = async (type: "ip" | "email", value: string, max: number, seconds: number) => {
    const key = digest(c.config.secret, `enquiry:${type}:${value}`);
    if (!(await rateLimit(c.db, key, max, seconds))) {
      c.res.setHeader("Retry-After", String(seconds));
      ensure(false, 429, "ENQUIRY_RATE_LIMITED", "Too many inquiries. Please try again later.");
    }
  };
  await limit("ip", c.req.ip ?? "unknown", 15, 3600);
  await limit("email", input.email, 3, 1800);
  await c.db.pool.query(
    "INSERT INTO studio.enquiries(kind,email,body) VALUES($1,$2,$3)",
    [kind, input.email, input.message],
  );
  return { accepted: true };
}

export function enquiryRoutes(r: Registry) {
  r.add("GET", "/contact", "public", empty, async () => ({ country: "India" }));
  r.add("POST", "/enquiries", "public", z.strictObject({
    ...enquiryFields,
    website: z.literal("").optional(),
  }), (c, input) => acceptEnquiry(c, input, "contact"));
}
