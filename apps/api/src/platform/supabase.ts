import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import type { RuntimeConfig } from "./config.js";
import { AppError, ensure } from "./errors.js";

const tokensSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
});
export type ProviderTokens = z.infer<typeof tokensSchema>;
const claimsSchema = z.object({
  sub: z.uuid(),
  session_id: z.uuid(),
  exp: z.number().int(),
  role: z.literal("authenticated"),
  aal: z.enum(["aal1", "aal2"]),
  amr: z.array(z.union([z.string(), z.object({ method: z.string(), timestamp: z.number().int() })])).optional(),
});
const accountSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  email_confirmed_at: z.iso.datetime({ offset: true }),
  banned_until: z.iso.datetime({ offset: true }).nullish(),
  factors: z.array(z.object({ id: z.uuid(), factor_type: z.string(), status: z.string() })).default([]),
});

export const signInRequired = () => new AppError(401, "AUTH_REQUIRED", "Sign in to continue");
const providerUnavailable = () => new AppError(503, "AUTH_UNAVAILABLE", "Sign-in is temporarily unavailable");

export class SupabaseAuth {
  private readonly keys;
  constructor(private readonly config: NonNullable<RuntimeConfig["supabase"]>) {
    this.keys = createRemoteJWKSet(new URL(config.issuer + "/.well-known/jwks.json"), {
      timeoutDuration: 3000,
      cooldownDuration: 5000,
    });
  }

  async claims(access: string) {
    try {
      const { payload } = await jwtVerify(access, this.keys, {
        issuer: this.config.issuer,
        audience: "authenticated",
        algorithms: ["ES256", "RS256"],
        requiredClaims: ["exp", "sub", "session_id"],
      });
      const claims = claimsSchema.parse(payload);
      const now = Date.now() / 1000;
      const totpTimes = (claims.amr ?? []).flatMap(method =>
        typeof method !== "string" && method.method === "totp" && method.timestamp > 0 && method.timestamp <= now
          ? [method.timestamp]
          : [],
      );
      return {
        subject: claims.sub,
        sessionId: claims.session_id,
        expiresAt: new Date(claims.exp * 1000),
        mfaAt: claims.aal === "aal2" && totpTimes.length ? new Date(Math.max(...totpTimes) * 1000) : null,
      };
    } catch {
      throw signInRequired();
    }
  }

  async request(path: string, method: "GET" | "POST" | "PUT", body?: object, access?: string) {
    let response: Response;
    try {
      response = await fetch(this.config.issuer + path, {
        method,
        headers: {
          apikey: this.config.key,
          "content-type": "application/json",
          ...(access && { authorization: "Bearer " + access }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.timeout(3000),
      });
    } catch {
      throw providerUnavailable();
    }
    if (response.status >= 500 || response.status === 429) throw providerUnavailable();
    if (!response.ok) throw signInRequired();
    if (response.status === 204) return null;
    try {
      return await response.json();
    } catch {
      throw providerUnavailable();
    }
  }

  async exchange(grant: "password" | "refresh_token" | "pkce", body: object) {
    return this.readTokens(await this.request("/token?grant_type=" + grant, "POST", body));
  }

  readTokens(value: unknown) {
    const tokens = tokensSchema.safeParse(value);
    if (!tokens.success) throw providerUnavailable();
    return tokens.data;
  }

  async account(access: string, subject: string) {
    const result = accountSchema.safeParse(await this.request("/user", "GET", undefined, access));
    ensure(result.success && result.data.id === subject &&
      (!result.data.banned_until || Date.parse(result.data.banned_until) <= Date.now()),
      401, "AUTH_REQUIRED", "Sign in to continue");
    return {
      email: result.data.email.toLowerCase(),
      factors: result.data.factors.filter(factor => factor.factor_type === "totp" && factor.status === "verified")
        .map(factor => factor.id),
    };
  }
}

