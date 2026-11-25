import { createHash } from "node:crypto";
import type { Request } from "express";
import type { Actor, Tx } from "./database.js";
import { digest, safeEqual, seal, token, unseal } from "./crypto.js";
import { AppError, ensure } from "./errors.js";
import type { Context, Registry } from "./http.js";
import { rateLimit } from "./outbox.js";
import { signInRequired, SupabaseAuth, type ProviderTokens } from "./supabase.js";
import { z } from "zod";

const empty = z.strictObject({});
const email = z.email().max(254).transform(value => value.toLowerCase());
const password = z.string().min(1).max(256);
const newPassword = password.min(12);
const opaque = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const factorId = z.uuid();
const purposeSchema = z.enum(["business", "recovery"]);
type Purpose = z.infer<typeof purposeSchema>;
type Session = {
  id: string;
  user_id: string;
  role: Actor["role"];
  email: string;
  csrf_digest: string;
  supabase_subject: string;
  provider_session_id: string;
  provider_envelope: string;
  provider_expires_at: Date;
  session_purpose: Purpose;
  provider_mfa_at: Date | null;
  pending_totp_id: string | null;
  hadTotp: boolean;
};
type Claims = Awaited<ReturnType<SupabaseAuth["claims"]>>;

export class SupabaseSessions {
  private readonly provider;
  private readonly secure;
  private readonly sessionCookie;
  private readonly csrfCookie;
  private readonly callbackCookie;

  constructor(private readonly registry: Registry) {
    this.provider = new SupabaseAuth(registry.config.supabase!);
    this.secure = registry.config.origin.startsWith("https:");
    const prefix = this.secure ? "__Host-" : "";
    this.sessionCookie = prefix + "dofida_session";
    this.csrfCookie = prefix + "dofida_csrf";
    this.callbackCookie = prefix + "dofida_callback";
  }

  private hash(value: string) {
    return digest(this.registry.config.secret, value);
  }

  private readCookie(req: Request, name: string) {
    const result = opaque.safeParse(req.cookies?.[name]);
    return result.success ? result.data : undefined;
  }

  private async find(req: Request, tx: Pick<Tx, "query">, lock = false) {
    const raw = this.readCookie(req, this.sessionCookie);
    if (!raw) return undefined;
    return this.readSession(tx, "s.token_digest=$1", this.hash(raw), lock);
  }

  private async readSession(tx: Pick<Tx, "query">, match: "s.token_digest=$1" | "s.id=$1", value: string, lock = false) {
    const { rows } = await tx.query<Session>(
      `SELECT s.id,s.user_id,s.csrf_digest,s.provider_session_id,s.provider_envelope,
              s.provider_expires_at,s.session_purpose,s.provider_mfa_at,s.pending_totp_id,u.role,u.email,u.supabase_subject,
              EXISTS(SELECT 1 FROM studio.auth_totp_history h WHERE h.subject=u.supabase_subject) AS "hadTotp"
         FROM studio.sessions s JOIN studio.users u ON u.id=s.user_id
        WHERE ${match} AND s.provider_session_id IS NOT NULL
          AND s.revoked_at IS NULL AND NOT u.disabled AND s.expires_at>now()
          AND s.last_seen_at>now()-CASE WHEN u.role='customer' THEN interval '7 days' ELSE interval '30 minutes' END`
        + (lock ? " FOR UPDATE OF s" : ""),
      [value],
    );
    return rows[0];
  }

  private bound(claims: Claims, row: Session) {
    if (claims.subject !== row.supabase_subject || claims.sessionId !== row.provider_session_id)
      throw signInRequired();
  }

  private requireMfa(row: Session, claims: Claims, factors: string[]) {
    return Boolean(row.provider_mfa_at && claims.mfaAt &&
      claims.mfaAt.getTime() === row.provider_mfa_at.getTime() && factors.length);
  }

  private async account(access: string, row: Session) {
    const account = await this.provider.account(access, row.supabase_subject);
    if (account.email !== row.email) throw signInRequired();
    return account;
  }

  async authenticate(req: Request): Promise<Actor | undefined> {
    const access = req.get("authorization")?.match(/^Bearer (\S{1,8192})$/)?.[1];
    if (!access) return;
    const row = await this.find(req, this.registry.db.pool);
    if (!row || row.session_purpose !== "business") return;
    const claims = await this.provider.claims(access);
    this.bound(claims, row);
    const account = await this.account(access, row);
    const current = await this.find(req, this.registry.db.pool);
    if (!current || current.id !== row.id || current.role !== row.role) return;
    const mfa = this.requireMfa(current, claims, account.factors);
    if (current.role !== "customer" || account.factors.length || current.hadTotp)
      ensure(mfa, 403, "MFA_REQUIRED", "Staff MFA is required");
    await this.registry.db.pool.query("UPDATE studio.sessions SET last_seen_at=now() WHERE id=$1 AND revoked_at IS NULL", [row.id]);
    return {
      id: current.user_id, role: current.role, sessionId: current.id, mfa,
      authenticatedAt: mfa ? current.provider_mfa_at! : new Date(0),
      csrfDigest: current.csrf_digest,
    };
  }

  async authorizeDownload(ticket: string, req: Request): Promise<Actor> {
    const pool = this.registry.db.pool;
    const { rows } = await pool.query<{ session_id: string }>(
      "SELECT session_id FROM studio.find_download($1)", [this.hash(ticket)]);
    if (!rows[0]) throw signInRequired();
    const row = await this.find(req, pool);
    if (!row || row.id !== rows[0].session_id || row.session_purpose !== "business") throw signInRequired();
    const { access_token: access } = this.credentials(row);
    const claims = await this.provider.claims(access);
    this.bound(claims, row);
    const account = await this.account(access, row);
    if (row.role !== "customer" || account.factors.length || row.hadTotp)
      ensure(this.requireMfa(row, claims, account.factors), 403, "MFA_REQUIRED", "Verify your authenticator to continue");
    return { id: row.user_id, role: row.role, sessionId: row.id, mfa: this.requireMfa(row, claims, account.factors),
      authenticatedAt: row.provider_mfa_at ?? new Date(0), csrfDigest: row.csrf_digest };
  }

  private csrf(ctx: Context, row: Session) {
    const value = opaque.safeParse(ctx.req.get("x-csrf-token"));
    ensure(value.success && safeEqual(this.hash(value.data), row.csrf_digest),
      403, "CSRF_REJECTED", "CSRF verification failed");
  }

  private credentials(row: Session) {
    return unseal<ProviderTokens>(this.registry.config.envelopeKey, row.provider_envelope);
  }

  private options(httpOnly: boolean, maxAge?: number) {
    return { secure: this.secure, httpOnly, sameSite: "lax" as const, path: "/", maxAge };
  }

  private issue(ctx: Context, session: string, csrf: string, purpose: Purpose) {
    const maxAge = (purpose === "recovery" ? 15 * 60 : 7 * 86400) * 1000;
    ctx.res.cookie(this.sessionCookie, session, this.options(true, maxAge));
    ctx.res.cookie(this.csrfCookie, csrf, this.options(false, maxAge));
  }

  private clear(ctx: Context) {
    ctx.res.clearCookie(this.sessionCookie, this.options(true));
    ctx.res.clearCookie(this.csrfCookie, this.options(false));
  }

  private async start(ctx: Context, tokens: ProviderTokens, purpose: Purpose) {
    const claims = await this.provider.claims(tokens.access_token);
    const account = await this.provider.account(tokens.access_token, claims.subject);
    const session = token(), csrf = token();
    const envelope = seal(ctx.config.envelopeKey, tokens);
    const row = await ctx.db.tx(undefined, async tx => {
      // Existing application accounts require explicit subject linking.
      await tx.query("INSERT INTO studio.users(email,supabase_subject) VALUES($1,$2) ON CONFLICT DO NOTHING",
        [account.email, claims.subject]);
      const { rows } = await tx.query<{ id: string; role: Actor["role"] }>(
        "SELECT id,role FROM studio.users WHERE supabase_subject=$1 AND email=$2 AND NOT disabled",
        [claims.subject, account.email],
      );
      if (!rows[0]) throw signInRequired();
      if (account.factors.length) await tx.query(
        "INSERT INTO studio.auth_totp_history(subject) VALUES($1) ON CONFLICT DO NOTHING", [claims.subject]);
      const previous = await this.find(ctx.req, tx, true);
      if (previous) await tx.query("UPDATE studio.sessions SET revoked_at=now() WHERE id=$1", [previous.id]);
      const mfaAt = account.factors.length ? claims.mfaAt : null;
      await tx.query(
        `INSERT INTO studio.sessions(token_digest,user_id,csrf_digest,mfa,expires_at,
          provider_session_id,provider_envelope,provider_expires_at,session_purpose,provider_mfa_at)
          VALUES($1,$2,$3,$4,now()+CASE WHEN $8='recovery' THEN interval '15 minutes' ELSE interval '7 days' END,
          $5,$6,$7,$8,$9)`,
        [this.hash(session), rows[0].id, this.hash(csrf), Boolean(mfaAt), claims.sessionId,
          envelope, claims.expiresAt, purpose, mfaAt],
      );
      return rows[0];
    });
    this.issue(ctx, session, csrf, purpose);
    return { signedIn: true, role: row.role };
  }

  private async revoke(tx: Pick<Tx, "query">, id: string) {
    await tx.query("UPDATE studio.sessions SET revoked_at=now() WHERE id=$1 AND revoked_at IS NULL", [id]);
  }

  // One request at a time may consume a rotating provider refresh token.
  private async withSession<T>(ctx: Context, csrf: boolean,
    action: (tx: Tx, row: Session, tokens: ProviderTokens, claims: Claims, factors: string[]) => Promise<T>,
  ) {
    const outcome = await ctx.db.tx(undefined, async tx => {
      const row = await this.find(ctx.req, tx, true);
      if (!row) throw signInRequired();
      if (csrf) this.csrf(ctx, row);
      let tokens = this.credentials(row);
      let claims: Claims;
      let factors: string[];
      try {
        if (row.provider_expires_at.getTime() <= Date.now() + 30_000) {
          tokens = await this.provider.exchange("refresh_token", { refresh_token: tokens.refresh_token });
          claims = await this.provider.claims(tokens.access_token);
          this.bound(claims, row);
          // Do not elevate the local assurance level or renew recent MFA on refresh.
          await tx.query("UPDATE studio.sessions SET provider_envelope=$2,provider_expires_at=$3 WHERE id=$1",
            [row.id, seal(ctx.config.envelopeKey, tokens), claims.expiresAt]);
        } else {
          claims = await this.provider.claims(tokens.access_token);
          this.bound(claims, row);
        }
        ({ factors } = await this.account(tokens.access_token, row));
      } catch (error) {
        if (!(error instanceof AppError) || (error.status !== 401 && error.status !== 503)) throw error;
        if (error.status === 401) await this.revoke(tx, row.id);
        return { error };
      }
      // A rejected business/MFA operation must still commit any rotated refresh token.
      try {
        const value = await action(tx, row, tokens, claims, factors);
        return { value };
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        return { error };
      }
    });
    if ("error" in outcome) throw outcome.error;
    return outcome.value;
  }

  private async emailFlow(ctx: Context, address: string, purpose: Purpose, initialPassword?: string) {
    const allowed = await rateLimit(ctx.db, this.hash("auth-email:" + address), 4, 900);
    const state = token(), verifier = token();
    if (!allowed) {
      ctx.res.cookie(this.callbackCookie, state, this.options(true, 900_000));
      return { accepted: true };
    }
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const redirect = new URL("/api/session/callback", ctx.config.origin);
    redirect.searchParams.set("state", state);
    await ctx.db.tx(undefined, async tx => {
      await tx.query("DELETE FROM studio.auth_callbacks WHERE expires_at<=now()");
      await tx.query(`INSERT INTO studio.auth_callbacks(state_digest,verifier_envelope,purpose,expires_at)
        VALUES($1,$2,$3,now()+interval '15 minutes')`,
        [this.hash(state), seal(ctx.config.envelopeKey, verifier), purpose]);
    });
    try {
      await this.provider.request(
        (purpose === "recovery" ? "/recover" : "/signup") + "?redirect_to=" + encodeURIComponent(redirect.href),
        "POST", { email: address, ...(initialPassword !== undefined && { password: initialPassword }),
          code_challenge: challenge, code_challenge_method: "s256" },
      );
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      // Provider acceptance, throttling and delivery failures share one browser response.
    }
    ctx.res.cookie(this.callbackCookie, state, this.options(true, 900_000));
    return { accepted: true };
  }

  register() {
    const add = (method: string, path: string, schema: z.ZodType, handler: Parameters<Registry["add"]>[4]) =>
      this.registry.add(method, "/internal/session/" + path, "bridge", schema, handler);

    add("POST", "sign-in", z.strictObject({ email, password }), async (ctx, input) => {
      const allowed = await rateLimit(ctx.db, this.hash("auth-login:" + input.email), 8, 900);
      ensure(allowed, 429, "RATE_LIMITED", "Please try again later");
      return this.start(ctx, await this.provider.exchange("password", input), "business");
    });
    add("POST", "tracking-sign-in", z.strictObject({
      trackingId: z.string().regex(/^DF-[1-9][0-9]{0,18}$/),
      password,
    }), async (ctx, input) => {
      const rateKey = this.hash("auth-tracking:" + input.trackingId);
      ensure(await rateLimit(ctx.db, rateKey, 8, 900), 429, "RATE_LIMITED", "Please try again later");
      const { rows: [target] } = await ctx.db.pool.query<{ project_id: string; email: string }>(
        "SELECT * FROM studio.tracking_login_target($1)", [input.trackingId],
      );
      if (!target) throw signInRequired();
      const email = target.email.toLowerCase();
      ensure(await rateLimit(ctx.db, this.hash("auth-login:" + email), 8, 900), 429, "RATE_LIMITED", "Please try again later");
      const tokens = await this.provider.exchange("password", { email, password: input.password });
      await this.start(ctx, tokens, "business");
      return { projectId: target.project_id };
    });
    add("POST", "sign-up", z.strictObject({ email, password: newPassword }), (ctx, input) =>
      this.emailFlow(ctx, input.email, "business", input.password));
    add("POST", "recover", z.strictObject({ email }), (ctx, input) => this.emailFlow(ctx, input.email, "recovery"));
    add("POST", "callback", z.strictObject({ state: opaque, code: z.string().min(1).max(512) }), async (ctx, input) => {
      const state = this.readCookie(ctx.req, this.callbackCookie);
      if (!state || !safeEqual(state, input.state)) throw signInRequired();
      const { rows } = await ctx.db.pool.query<{ verifier_envelope: string; purpose: Purpose }>(
        "DELETE FROM studio.auth_callbacks WHERE state_digest=$1 AND expires_at>now() RETURNING verifier_envelope,purpose",
        [this.hash(state)],
      );
      ctx.res.clearCookie(this.callbackCookie, this.options(true));
      if (!rows[0]) throw signInRequired();
      const tokens = await this.provider.exchange("pkce", {
        auth_code: input.code, code_verifier: unseal<string>(ctx.config.envelopeKey, rows[0].verifier_envelope),
      });
      return this.start(ctx, tokens, rows[0].purpose);
    });

    const status = (ctx: Context, csrf: boolean) => this.withSession(ctx, csrf, async (_tx, row, _tokens, claims, factors) => ({
      signedIn: true,
      role: row.role,
      recovery: row.session_purpose === "recovery",
      mfaRequired: (row.role !== "customer" || factors.length > 0 || row.hadTotp) && !this.requireMfa(row, claims, factors),
      canEnroll: row.session_purpose === "business" && factors.length === 0 && !row.hadTotp,
      factors,
    }));
    add("GET", "status", empty, async ctx => {
      try { return await status(ctx, false); }
      catch (error) {
        if (!(error instanceof AppError) || error.status !== 401) throw error;
        // A concurrent rotation may have already set replacement cookies.
        return { signedIn: false };
      }
    });
    add("POST", "refresh", empty, ctx => status(ctx, true));
    add("GET", "access", empty, ctx => this.withSession(ctx, false, async (_tx, row, tokens, claims, factors) => {
      ensure(row.session_purpose === "business", 403, "RECOVERY_ONLY", "Finish password recovery first");
      if (row.role !== "customer" || factors.length || row.hadTotp)
        ensure(this.requireMfa(row, claims, factors), 403, "MFA_REQUIRED", "Verify your authenticator to continue");
      return { access: tokens.access_token };
    }));
    add("POST", "enroll", empty, ctx => this.withSession(ctx, true, async (tx, row, tokens, _claims, factors) => {
      ensure(row.session_purpose === "business" && !factors.length && !row.hadTotp,
        403, "MFA_ENROLLMENT_DENIED", "Authenticator setup is unavailable");
      const result = await this.provider.request("/factors", "POST",
        { factor_type: "totp" }, tokens.access_token);
      const factor = z.object({ id: factorId, totp: z.object({ secret: z.string().regex(/^[A-Z2-7]+=*$/i) }) }).parse(result);
      await tx.query("UPDATE studio.sessions SET pending_totp_id=$2 WHERE id=$1", [row.id, factor.id]);
      return { id: factor.id, setupKey: factor.totp.secret };
    }));
    add("POST", "challenge", z.strictObject({ factorId }), (ctx, input) =>
      this.withSession(ctx, true, async (_tx, row, tokens, _claims, factors) => {
        ensure(factors.includes(input.factorId) || (row.session_purpose === "business" &&
          !factors.length && !row.hadTotp && row.pending_totp_id === input.factorId),
          403, "MFA_FACTOR_DENIED", "Authenticator is unavailable");
        const result = await this.provider.request("/factors/" + input.factorId + "/challenge", "POST", {}, tokens.access_token);
        return { challengeId: z.object({ id: z.uuid() }).parse(result).id };
      }));
    add("POST", "verify", z.strictObject({ factorId, challengeId: z.uuid(), code: z.string().regex(/^\d{6}$/) }), async (ctx, input) => {
      const rotation = await this.withSession(ctx, true, async (tx, row, current, _claims, factors) => {
        ensure(factors.includes(input.factorId) || (row.session_purpose === "business" &&
          !factors.length && !row.hadTotp && row.pending_totp_id === input.factorId),
          403, "MFA_FACTOR_DENIED", "Authenticator is unavailable");
        const tokens = this.provider.readTokens(await this.provider.request("/factors/" + input.factorId + "/verify", "POST",
          { challenge_id: input.challengeId, code: input.code }, current.access_token));
        const claims = await this.provider.claims(tokens.access_token);
        this.bound(claims, row);
        ensure(claims.mfaAt, 403, "MFA_REQUIRED", "Authenticator verification failed");
        await tx.query("INSERT INTO studio.auth_totp_history(subject) VALUES($1) ON CONFLICT DO NOTHING", [claims.subject]);
        const session = token(), csrf = token();
        await tx.query(`UPDATE studio.sessions SET token_digest=$2,csrf_digest=$3,provider_envelope=$4,
          provider_expires_at=$5,provider_mfa_at=$6,pending_totp_id=NULL,mfa=true,last_seen_at=now() WHERE id=$1`,
          [row.id, this.hash(session), this.hash(csrf), seal(ctx.config.envelopeKey, tokens), claims.expiresAt, claims.mfaAt]);
        return { session, csrf, purpose: row.session_purpose };
      });
      this.issue(ctx, rotation.session, rotation.csrf, rotation.purpose);
      return { verified: true };
    });
    add("POST", "reset-password", z.strictObject({ password: newPassword }), async (ctx, input) => {
      const access = await this.withSession(ctx, true, async (tx, row, tokens, claims, factors) => {
        ensure(row.session_purpose === "recovery", 403, "RECOVERY_REQUIRED", "Start password recovery first");
        if (row.role !== "customer" || factors.length || row.hadTotp)
          ensure(this.requireMfa(row, claims, factors), 403, "MFA_REQUIRED", "Verify your existing authenticator to reset your password");
        await this.provider.request("/user", "PUT", input, tokens.access_token);
        await tx.query("UPDATE studio.sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL", [row.user_id]);
        return tokens.access_token;
      });
      this.clear(ctx);
      await this.provider.request("/logout?scope=global", "POST", undefined, access).catch(() => {});
      return { signedIn: false };
    });
    add("POST", "sign-out", empty, async ctx => {
      const access = await ctx.db.tx(undefined, async tx => {
        const row = await this.find(ctx.req, tx, true);
        if (!row) return;
        this.csrf(ctx, row);
        await this.revoke(tx, row.id);
        return this.credentials(row).access_token;
      });
      this.clear(ctx);
      if (access) await this.provider.request("/logout?scope=local", "POST", undefined, access).catch(() => {});
      return { signedIn: false };
    });
  }
}


