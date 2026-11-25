import { z } from "zod";
import { randomInt, randomUUID, createHash } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Registry, Context } from "../platform/http.js";
import type { Tx } from "../platform/database.js";
import { digest, safeEqual, seal, unseal, token } from "../platform/crypto.js";
import { ensure } from "../platform/errors.js";
import { rateLimit, enqueue, audit } from "../platform/outbox.js";
import { user, staff, recent } from "../platform/access.js";
import { empty, uuid } from "./catalog.js";

export async function sendMail(
  tx: Tx,
  c: Context,
  message: Record<string, unknown>,
  key: string,
  minutes = 10,
) {
  await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", ["mail:" + key]);
  const existing = await tx.query("SELECT 1 FROM studio.outbox WHERE dedupe_key=$1", [key]);
  if (existing.rowCount) return;
  const row = (
    await tx.query(
      `INSERT INTO studio.secure_envelopes(ciphertext,expires_at) VALUES($1,now()+$2*interval '1 minute') RETURNING id`,
      [seal(c.config.envelopeKey, message), minutes],
    )
  ).rows[0];
  await enqueue(tx, "mail", key, { envelopeId: row.id });
}
export async function issueSession(
  tx: Tx,
  c: Context,
  userId: string,
  mfa = false,
  projectId?: string,
  grantId?: string,
) {
  const raw = token(),
    csrf = token();
  const row = (
    await tx.query(
      `INSERT INTO studio.sessions(token_digest,user_id,csrf_digest,mfa,project_id,grant_id,expires_at) VALUES($1,$2,$3,$4,$5,$6,now()+CASE WHEN $5::uuid IS NOT NULL THEN interval '30 minutes' WHEN $4 THEN interval '12 hours' ELSE interval '30 days' END) RETURNING id`,
      [
        digest(c.config.secret, raw),
        userId,
        digest(c.config.secret, csrf),
        mfa,
        projectId ?? null,
        grantId ?? null,
      ],
    )
  ).rows[0];
  const prefix = c.config.production ? "__Host-" : "";
  c.res.cookie(prefix + "studio", raw, {
    httpOnly: true,
    secure: c.config.production,
    sameSite: "lax",
    path: "/",
    maxAge: projectId ? 1800000 : mfa ? 43200000 : 2592000000,
  });
  c.res.cookie(prefix + "studio_csrf", csrf, {
    httpOnly: false,
    secure: c.config.production,
    sameSite: "lax",
    path: "/",
  });
  return row.id as string;
}
export async function ensureCustomer(tx: Tx, email: string) {
  const row = (
    await tx.query(
      `INSERT INTO studio.users(email) VALUES($1) ON CONFLICT(email) DO UPDATE SET email=EXCLUDED.email RETURNING id,role,disabled`,
      [email],
    )
  ).rows[0];
  ensure(!row.disabled, 403, "ACCOUNT_DISABLED", "This account is unavailable");
  return row;
}
export function identityRoutes(r: Registry) {
  r.add(
    "POST",
    "/auth/challenges",
    "public",
    z.strictObject({ email: z.email().max(254) }),
    async (c, d) => {
      const email = d.email.toLowerCase();
      ensure(
        await rateLimit(
          c.db,
          "login:" + digest(c.config.secret, email),
          3,
          3600,
        ),
        429,
        "RATE_LIMITED",
        "Try again later",
      );
      return c.db.tx(undefined, async (tx) => {
        await tx.query(`SELECT pg_advisory_xact_lock(hashtextextended($1,0))`, [
          "login:" + email,
        ]);
        const latest = (
          await tx.query(
            `SELECT id,created_at FROM studio.challenges WHERE email=$1 AND purpose='login' AND used_at IS NULL AND expires_at>now() ORDER BY created_at DESC LIMIT 1`,
            [email],
          )
        ).rows[0];
        if (
          latest &&
          Date.now() - new Date(latest.created_at).getTime() < 60000
        )
          return { challengeId: latest.id, accepted: true };
        await tx.query(
          `UPDATE studio.challenges SET used_at=now() WHERE email=$1 AND purpose='login' AND used_at IS NULL`,
          [email],
        );
        const id = randomUUID(),
          proof = String(randomInt(0, 1000000)).padStart(6, "0");
        await tx.query(
          `INSERT INTO studio.challenges(id,email,purpose,proof_digest,expires_at) VALUES($1,$2,'login',$3,now()+interval '5 minutes')`,
          [id, email, digest(c.config.secret, id + ":" + proof)],
        );
        await sendMail(
          tx,
          c,
          {
            to: email,
            subject: "Your studio sign-in code",
            text: `Your code is ${proof}. It expires in five minutes.`,
            proof,
            challengeId: id,
          },
          "challenge:" + id,
          5,
        );
        return { challengeId: id, accepted: true };
      });
    },
  );
  r.add(
    "POST",
    "/auth/verify",
    "public",
    z.strictObject({ challengeId: uuid, proof: z.string().length(6) }),
    async (c, d) => {
      const result = await c.db.tx(undefined, async (tx) => {
        const challenge = (
          await tx.query(
            `SELECT * FROM studio.challenges WHERE id=$1 AND purpose='login' FOR UPDATE`,
            [d.challengeId],
          )
        ).rows[0];
        if (
          !challenge ||
          challenge.used_at ||
          new Date(challenge.expires_at).getTime() < Date.now() ||
          challenge.attempts >= 5
        )
          return false;
        await tx.query(
          "UPDATE studio.challenges SET attempts=attempts+1 WHERE id=$1",
          [challenge.id],
        );
        if (
          !safeEqual(
            challenge.proof_digest,
            digest(c.config.secret, challenge.id + ":" + d.proof),
          )
        )
          return false;
        await tx.query(
          "UPDATE studio.challenges SET used_at=now() WHERE id=$1",
          [challenge.id],
        );
        const account = await ensureCustomer(tx, challenge.email);
        await issueSession(tx, c, account.id);
        await audit(tx, account.id, "session.email_verified", undefined);
        return true;
      });
      ensure(result, 401, "INVALID_PROOF", "The code is invalid or expired");
      return { verified: true };
    },
  );
  r.add("GET", "/me", "user", empty, async (c) => {
    const a = user(c.actor);
    const row = (
      await c.db.pool.query(
        "SELECT id,email,display_name FROM studio.users WHERE id=$1",
        [a.id],
      )
    ).rows[0];
    return {
      ...row,
      role: a.role,
      mfa: a.mfa,
      projectScope: a.projectId ?? null,
    };
  });
  r.add("POST", "/auth/logout", "user", empty, async (c) => {
    const a = user(c.actor);
    await c.db.pool.query(
      "UPDATE studio.sessions SET revoked_at=now() WHERE id=$1",
      [a.sessionId],
    );
    c.res.clearCookie((c.config.production ? "__Host-" : "") + "studio", {
      path: "/",
    });
    c.res.clearCookie((c.config.production ? "__Host-" : "") + "studio_csrf", {
      path: "/",
    });
    return { signedOut: true };
  });
  r.add(
    "POST",
    "/staff/invitations",
    "staff",
    z.strictObject({
      email: z.email().max(254),
      role: z.enum(["creative", "manager", "finance", "support"]),
    }),
    async (c, d) => {
      const a = staff(c.actor, ["owner"]);
      recent(a);
      return c.db.tx(a, async (tx) => {
        const raw = token();
        const row = (
          await tx.query(
            `INSERT INTO studio.invitations(email,kind,role,token_digest,expires_at,invited_by) VALUES($1,'staff',$2,$3,now()+interval '7 days',$4) RETURNING id`,
            [d.email.toLowerCase(), d.role, digest(c.config.secret, raw), a.id],
          )
        ).rows[0];
        await sendMail(
          tx,
          c,
          {
            to: d.email,
            subject: "Studio staff invitation",
            text: `Accept your staff invitation using this code: ${raw}. Sign in with your verified MFA identity first.`,
            invitation: raw,
          },
          "invite:" + row.id,
          10080,
        );
        await audit(tx, a.id, "staff.invited", row.id);
        return { id: row.id };
      });
    },
  );
  r.add(
    "POST",
    "/staff/invitations/accept",
    "user",
    z.strictObject({ invitation: z.string().min(30).max(100) }),
    async (c, d) => {
      const a = user(c.actor);
      ensure(
        a.mfa && !a.projectId,
        403,
        "MFA_REQUIRED",
        "Sign in through the configured MFA identity provider",
      );
      return c.db.tx(a, async (tx) => {
        const row = (
          await tx.query(
            `SELECT i.*,u.email AS actor_email FROM studio.invitations i CROSS JOIN studio.users u WHERE i.token_digest=$1 AND u.id=$2 AND i.kind='staff' FOR UPDATE OF i`,
            [digest(c.config.secret, d.invitation), a.id],
          )
        ).rows[0];
        ensure(
          row &&
            !row.accepted_at &&
            new Date(row.expires_at) > new Date() &&
            row.email === row.actor_email,
          403,
          "INVALID_INVITATION",
          "Invitation is invalid",
        );
        await tx.query(
          "UPDATE studio.invitations SET accepted_at=now() WHERE id=$1",
          [row.id],
        );
        await tx.query("UPDATE studio.users SET role=$2 WHERE id=$1", [
          a.id,
          row.role,
        ]);
        await tx.query(
          "UPDATE studio.sessions SET revoked_at=now() WHERE user_id=$1",
          [a.id],
        );
        await audit(tx, a.id, "staff.accepted", row.id);
        return { accepted: true, signInAgain: true };
      });
    },
  );
  r.add("POST", "/staff/users/:id/revoke", "staff", empty, async (c) => {
    const a = staff(c.actor, ["owner"]);
    recent(a);
    ensure(
      c.params.id !== a.id,
      409,
      "SELF_REVOKE",
      "Use the owner recovery process",
    );
    return c.db.tx(a, async (tx) => {
      const authorized = await tx.query("SELECT studio.recent_admin() AS allowed");
      ensure(authorized.rows[0].allowed,403,"FORBIDDEN","Recent staff MFA is required");
      const disabled = await tx.query(
        `UPDATE studio.users SET disabled=true WHERE id=$1 AND role<>'owner' RETURNING id`,
        [c.params.id],
      );
      ensure(disabled.rowCount,404,"NOT_FOUND","Account not found");
      await tx.query(
        "UPDATE studio.sessions SET revoked_at=now() WHERE user_id=$1",
        [c.params.id],
      );
      await audit(tx, a.id, "staff.revoked", c.params.id);
      return { revoked: true };
    });
  });
  oidcRoutes(r);
}

function oidcRoutes(r: Registry) {
  let cached: { expires: number; metadata: any } | undefined;
  const metadata = async () => {
    const issuer = r.config.oidc.issuer;
    ensure(
      issuer && r.config.oidc.clientId,
      503,
      "IDENTITY_NOT_CONFIGURED",
      "MFA identity provider is not configured",
    );
    ensure(
      new URL(issuer).protocol === "https:",
      503,
      "IDENTITY_NOT_CONFIGURED",
      "The identity provider must use HTTPS",
    );
    if (cached && cached.expires > Date.now()) return cached.metadata;
    const response = await fetch(
      issuer.replace(/\/$/, "") + "/.well-known/openid-configuration",
      { signal: AbortSignal.timeout(8000), redirect: "error" },
    );
    ensure(
      response.ok,
      503,
      "IDENTITY_UNAVAILABLE",
      "Identity provider unavailable",
    );
    const text = await response.text();
    ensure(
      text.length < 65536,
      503,
      "IDENTITY_UNAVAILABLE",
      "Invalid provider response",
    );
    const value = JSON.parse(text);
    ensure(
      value.issuer === issuer,
      503,
      "IDENTITY_UNAVAILABLE",
      "Provider issuer mismatch",
    );
    for (const key of ["authorization_endpoint", "token_endpoint", "jwks_uri"])
      ensure(
        typeof value[key] === "string" &&
          new URL(value[key]).protocol === "https:",
        503,
        "IDENTITY_UNAVAILABLE",
        "Invalid provider endpoint",
      );
    cached = { expires: Date.now() + 600000, metadata: value };
    return value;
  };
  r.add("GET", "/auth/oidc/start", "public", empty, async (c) => {
    const m = await metadata(),
      state = token(),
      nonce = token(),
      verifier = token();
    await c.db.pool.query(
      `INSERT INTO studio.oidc_requests(state_digest,nonce,verifier_envelope,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')`,
      [
        digest(c.config.secret, state),
        nonce,
        seal(c.config.envelopeKey, verifier),
      ],
    );
    c.res.cookie((c.config.production ? "__Host-" : "") + "oidc", state, {
      secure: c.config.production,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600000,
    });
    const url = new URL(m.authorization_endpoint);
    url.search = new URLSearchParams({
      client_id: c.config.oidc.clientId!,
      redirect_uri: c.config.origin + "/api/v1/auth/oidc/callback",
      response_type: "code",
      scope: "openid email profile",
      state,
      nonce,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    }).toString();
    c.res.redirect(url.href);
  });
  r.add("GET", "/auth/oidc/callback", "public", empty, async (c) => {
    const state = z.string().min(30).max(100).parse(c.req.query.state),
      code = z.string().min(1).max(2048).parse(c.req.query.code);
    const cookie =
      c.req.cookies?.[(c.config.production ? "__Host-" : "") + "oidc"];
    ensure(
      typeof cookie === "string" && safeEqual(state, cookie),
      401,
      "INVALID_STATE",
      "Identity state is invalid",
    );
    const row = (
      await c.db.pool.query(
        `UPDATE studio.oidc_requests SET used_at=now() WHERE state_digest=$1 AND used_at IS NULL AND expires_at>now() RETURNING *`,
        [digest(c.config.secret, state)],
      )
    ).rows[0];
    ensure(row, 401, "INVALID_STATE", "Identity state is expired");
    const m = await metadata();
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: c.config.origin + "/api/v1/auth/oidc/callback",
      client_id: c.config.oidc.clientId!,
      code_verifier: unseal<string>(
        c.config.envelopeKey,
        row.verifier_envelope,
      ),
    });
    const headers: Record<string, string> = {
      "Content-Type": "application/x-www-form-urlencoded",
    };
    if (c.config.oidc.secret)
      headers.Authorization =
        "Basic " +
        Buffer.from(
          encodeURIComponent(c.config.oidc.clientId!) +
            ":" +
            encodeURIComponent(c.config.oidc.secret),
        ).toString("base64");
    const response = await fetch(m.token_endpoint, {
      method: "POST",
      body,
      headers,
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    ensure(
      response.ok,
      401,
      "INVALID_IDENTITY",
      "Identity verification failed",
    );
    const tokens = (await response.json()) as any;
    const { payload } = await jwtVerify(
      tokens.id_token,
      createRemoteJWKSet(new URL(m.jwks_uri)),
      { issuer: c.config.oidc.issuer, audience: c.config.oidc.clientId },
    );
    ensure(
      payload.nonce === row.nonce &&
        payload.email_verified === true &&
        typeof payload.email === "string" &&
        payload.sub,
      401,
      "INVALID_IDENTITY",
      "A verified identity is required",
    );
    if (Array.isArray(payload.aud) && payload.aud.length > 1)
      ensure(
        payload.azp === c.config.oidc.clientId,
        401,
        "INVALID_IDENTITY",
        "Invalid authorized party",
      );
    const mfa = Array.isArray(payload.amr) && payload.amr.includes("mfa");
    await c.db.tx(undefined, async (tx) => {
      const identity = (
        await tx.query(
          "SELECT user_id FROM studio.identities WHERE issuer=$1 AND subject=$2",
          [payload.iss, payload.sub],
        )
      ).rows[0];
      const account = identity
        ? (
            await tx.query(
              "SELECT id,role,disabled FROM studio.users WHERE id=$1",
              [identity.user_id],
            )
          ).rows[0]
        : await ensureCustomer(
            tx,
            z.email().parse(payload.email).toLowerCase(),
          );
      ensure(
        account && !account.disabled,
        403,
        "ACCOUNT_DISABLED",
        "Account unavailable",
      );
      ensure(
        account.role === "customer" || mfa,
        403,
        "MFA_REQUIRED",
        "Staff sign-in requires provider-verified MFA",
      );
      if (!identity)
        await tx.query(
          "INSERT INTO studio.identities(user_id,issuer,subject) VALUES($1,$2,$3)",
          [account.id, payload.iss, payload.sub],
        );
      await issueSession(tx, c, account.id, mfa);
      await audit(tx, account.id, "session.oidc_verified", undefined);
    });
    c.res.clearCookie((c.config.production ? "__Host-" : "") + "oidc", {
      path: "/",
    });
    return { verified: true };
  });
}
