import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import EmbeddedPostgres from "embedded-postgres";
import { exportJWK, generateKeyPair, jwtVerify, SignJWT } from "jose";
import pg from "pg";
import { buildApp } from "../apps/api/src/app.js";
import { parseConfig } from "../apps/api/src/platform/config.js";
import { digest, unseal } from "../apps/api/src/platform/crypto.js";
import { migrate } from "../packages/database/migrate.js";

const secret = () => randomBytes(32).toString("hex");
const email = "staff@example.test";
const password = "fixture-password";
const subject = randomUUID();
const clientSubject = randomUUID();
const clientEmail = "new-client@example.test";
const factorId = randomUUID();
const challengeId = randomUUID();

async function listen(server: ReturnType<typeof createServer>) {
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert(address && typeof address !== "string");
  return address.port;
}

async function freePort() {
  const server = createServer();
  const port = await listen(server);
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

async function payload(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}

async function fixture() {
  const keys = await generateKeyPair("ES256", { extractable: true });
  const jwk = { ...await exportJWK(keys.publicKey), kid: "fixture", alg: "ES256" };
  const sessions = new Map<string, { refresh: string; mfa?: number; client?: boolean }>();
  let issuer = "";
  let verified = false;
  let banned = false;
  let refreshes = 0;
  let passwordUpdates = 0;
  let pkce: { challenge: string; redirect: string; signup: boolean } | undefined;

  const jwt = (sid: string, mfa?: number, options: { issuer?: string; seconds?: number; sub?: string } = {}) =>
    new SignJWT({ role: "authenticated", session_id: sid, aal: mfa ? "aal2" : "aal1",
      amr: mfa ? [{ method: "totp", timestamp: mfa }] : [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
    }).setProtectedHeader({ alg: "ES256", kid: "fixture" }).setIssuer(options.issuer ?? issuer)
      .setSubject(options.sub ?? subject).setAudience("authenticated")
      .setExpirationTime(Math.floor(Date.now() / 1000) + (options.seconds ?? 300)).sign(keys.privateKey);
  async function tokens(sid: string, seconds = 300) {
    const session = sessions.get(sid)!;
    session.refresh = secret();
    return { access_token: await jwt(sid, session.mfa, { seconds, sub: session.client ? clientSubject : subject }), refresh_token: session.refresh };
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", issuer);
    const path = url.pathname.slice("/auth/v1".length);
    const body = await payload(req);
    const json = (data: unknown, status = 200) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(data));
    };
    if (path === "/.well-known/jwks.json") return json({ keys: [jwk] });
    if (req.headers.apikey !== "sb_publishable_fixture") return json({}, 403);
    if (path === "/recover" || path === "/signup") {
      const signup = path === "/signup";
      if (body.email !== (signup ? clientEmail : email)) return json({ diagnostic: "unknown fixture address" }, 400);
      pkce = { challenge: body.code_challenge, redirect: url.searchParams.get("redirect_to")!, signup };
      return json({});
    }
    if (path === "/token") {
      const grant = url.searchParams.get("grant_type");
      if (grant === "refresh_token") {
        const id = [...sessions].find(([, value]) => value.refresh === body.refresh_token)?.[0];
        if (!id) return json({}, 400);
        refreshes++;
        await delay(70);
        return json(await tokens(id));
      }
      if (grant === "password" && (![email, clientEmail].includes(body.email) || body.password !== password)) return json({}, 400);
      let client = grant === "password" && body.email === clientEmail;
      if (grant === "pkce") {
        if (!pkce || body.auth_code !== "fixture-email-code" ||
          pkce.challenge !== createHash("sha256").update(body.code_verifier).digest("base64url")) return json({}, 400);
        client = pkce.signup;
        pkce = undefined;
      }
      const id = randomUUID();
      sessions.set(id, { refresh: "", client });
      return json(await tokens(id));
    }
    let sid: string;
    try {
      const { payload } = await jwtVerify(req.headers.authorization?.slice(7) ?? "", keys.publicKey, { issuer });
      sid = String(payload.session_id);
    } catch {
      return json({}, 401);
    }
    const session = sessions.get(sid);
    if (!session || banned) return json({}, 403);
    if (path === "/user" && req.method === "GET") return json({
      id: session.client ? clientSubject : subject, email: session.client ? clientEmail : email, email_confirmed_at: new Date().toISOString(),
      factors: !session.client && verified ? [{ id: factorId, factor_type: "totp", status: "verified" }] : [],
    });
    if (path === "/user" && req.method === "PUT") {
      if (!session.mfa) return json({}, 403);
      passwordUpdates++;
      return json({});
    }
    if (path === "/factors") return json({ id: factorId, totp: { secret: "ABCDEF234567" } });
    if (path === "/factors/" + factorId + "/challenge") return json({ id: challengeId });
    if (path === "/factors/" + factorId + "/verify") {
      if (body.challenge_id !== challengeId || body.code !== "123456") return json({}, 400);
      verified = true;
      session.mfa = Math.floor(Date.now() / 1000);
      return json(await tokens(sid));
    }
    if (path === "/logout") {
      if (url.searchParams.get("scope") === "global") sessions.clear();
      else sessions.delete(sid);
      res.writeHead(204).end();
      return;
    }
    return json({}, 404);
  }

  const server = createServer((req, res) => {
    void handle(req, res).catch(() => { res.writeHead(500).end(); });
  });
  const origin = "http://127.0.0.1:" + await listen(server);
  issuer = origin + "/auth/v1";
  return {
    origin, server, jwt, get pkce() { return pkce; },
    get refreshes() { return refreshes; },
    get passwordUpdates() { return passwordUpdates; },
    set banned(value: boolean) { banned = value; },
    set verified(value: boolean) { verified = value; },
  };
}

type Jar = Record<string, string>;
function capture(jar: Jar, response: Response) {
  for (const line of response.headers.getSetCookie()) {
    const [name, value] = line.split(";", 1)[0]!.split("=", 2);
    if (name && value) jar[name] = value;
    else if (name) delete jar[name];
  }
}

test("F07 Supabase session integration", { timeout: 120_000 }, async t => {
  const provider = await fixture();
  t.after(() => { provider.server.close(); });
  const pgPort = await freePort();
  const dbPassword = secret();
  const apiPassword = secret();
  const pgDirectory = await mkdtemp(join(tmpdir(), "dofida-f07-"));
  const cluster = new EmbeddedPostgres({
    databaseDir: pgDirectory, port: pgPort, user: "postgres", password: dbPassword,
    persistent: false, onLog: () => {}, onError: () => {},
  });
  await cluster.initialise();
  await cluster.start();
  let client: pg.Client | undefined;
  let runtime: Awaited<ReturnType<typeof buildApp>> | undefined;
  t.after(async () => {
    try {
      if (runtime) { await runtime.app.close(); await runtime.db.close(); }
      await client?.end();
    } finally { await cluster.stop(); }
  });
  await cluster.createDatabase("studio_test");
  const adminUrl = `postgresql://postgres:${dbPassword}@127.0.0.1:${pgPort}/studio_test`;
  const admin = client = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query("CREATE ROLE studio_api LOGIN PASSWORD '" + apiPassword + "'; CREATE ROLE studio_worker NOLOGIN");
  await migrate(adminUrl);
  const id = randomUUID();
  await admin.query("INSERT INTO studio.users(id,email,role,supabase_subject) VALUES($1,$2,'owner',$3)", [id, email, subject]);
  const bridge = secret();
  const site = "http://127.0.0.1:" + await freePort();
  const config = parseConfig({
    NODE_ENV: "test", DATABASE_URL: `postgresql://studio_api:${apiPassword}@127.0.0.1:${pgPort}/studio_test`,
    TOKEN_SECRET: secret(), ENVELOPE_KEY: secret(), PUBLIC_ORIGIN: site, SUPABASE_URL: provider.origin,
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture", DOFIDA_SESSION_BRIDGE_SECRET: bridge,
  });
  const { app, db } = runtime = await buildApp(config);
  await db.requireRuntimeRole("studio_api");
  await app.listen(0, "127.0.0.1");
  const base = await app.getUrl() + "/api/v1";
  const jar: Jar = {};
  async function call(path: string, { cookies = jar, body, access, trusted = true }: {
    cookies?: Jar; body?: object; access?: string; trusted?: boolean;
  } = {}) {
    return fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "content-type": "application/json",
        ...(trusted && { "x-dofida-session-bridge": bridge }),
        ...(access && { authorization: "Bearer " + access }),
        cookie: Object.entries(cookies).map(([name, value]) => name + "=" + value).join("; "),
        "x-csrf-token": cookies.dofida_csrf ?? "",
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  }
  const auth = (action: string, body?: object, cookies = jar) =>
    call("/internal/session/" + action, { body, cookies });
  const data = async (response: Response) => (await response.json()).data;

  await t.test("password login stores only opaque browser cookies and encrypted provider tokens", async () => {
    assert.equal((await call("/internal/session/status", { trusted: false })).status, 401);
    assert.equal((await call("/auth/verify", { body: {} })).status, 404);
    assert.equal((await call("/downloads/" + secret())).status, 401);
    assert.equal((await call("/tracking/challenges/verify", { body: {} })).status, 404);
    assert.equal((await auth("sign-in", { email, password: "incorrect" })).status, 401);
    const response = await auth("sign-in", { email, password });
    assert.equal(response.status, 200);
    capture(jar, response);
    assert(response.headers.getSetCookie().some(line => /^dofida_session=.*HttpOnly/i.test(line)));
    assert.deepEqual(await data(response), { signedIn: true, role: "owner" });
    const stored = (await admin.query("SELECT token_digest,provider_envelope FROM studio.sessions WHERE user_id=$1", [id])).rows[0];
    assert.equal(stored.token_digest, digest(config.secret, jar.dofida_session!));
    const providerTokens = unseal<{ access_token: string; refresh_token: string }>(config.envelopeKey, stored.provider_envelope);
    assert(!stored.provider_envelope.includes(providerTokens.refresh_token));
    assert(!JSON.stringify(jar).includes(providerTokens.access_token));
    assert.equal((await auth("access")).status, 403);
    assert.equal((await call("/staff/projects", { access: providerTokens.access_token })).status, 403);
  });

  await t.test("enrollment verifies TOTP and rotates cookies before staff access", async () => {
    const prior = { ...jar };
    assert.equal((await auth("enroll", {}, { dofida_session: jar.dofida_session! })).status, 403);
    const enrollment = await auth("enroll", {});
    assert.equal(enrollment.status, 200);
    assert.equal((await data(enrollment)).id, factorId);
    assert.equal((await auth("challenge", { factorId: randomUUID() })).status, 403);
    assert.equal((await data(await auth("challenge", { factorId }))).challengeId, challengeId);
    assert.equal((await auth("verify", { factorId, challengeId, code: "222222" })).status, 401);
    const verification = await auth("verify", { factorId, challengeId, code: "123456" });
    assert.equal(verification.status, 200);
    capture(jar, verification);
    assert.notEqual(prior.dofida_session, jar.dofida_session);
    assert.notEqual(prior.dofida_csrf, jar.dofida_csrf);
    assert.equal((await auth("access", undefined, prior)).status, 401);
    const access = (await data(await auth("access"))).access;
    assert.equal((await call("/staff/projects", { access })).status, 200);
    assert.equal((await call("/staff/projects", { access, trusted: false })).status, 401);
    const sid = (await admin.query("SELECT provider_session_id FROM studio.sessions WHERE user_id=$1", [id])).rows[0].provider_session_id;
    const now = Math.floor(Date.now() / 1000);
    const target = randomUUID();
    await admin.query("INSERT INTO studio.users(id,email) VALUES($1,$2)", [target, "suspended@example.test"]);
    await admin.query(`INSERT INTO studio.sessions(token_digest,user_id,csrf_digest,expires_at)
      VALUES($1,$2,$3,now()+interval '1 hour')`, [secret(), target, secret()]);
    assert.equal((await call("/staff/users/" + target + "/revoke", { access, body: {} })).status, 200);
    const revoked = (await admin.query(`SELECT u.disabled,s.revoked_at FROM studio.users u
      JOIN studio.sessions s ON s.user_id=u.id WHERE u.id=$1`, [target])).rows[0];
    assert(revoked.disabled && revoked.revoked_at);
    for (const jwt of [
      await provider.jwt(sid, now, { issuer: "https://wrong.example.test/auth/v1" }),
      await provider.jwt(sid, now, { seconds: -30 }),
      await provider.jwt(sid, now, { sub: randomUUID() }),
      await provider.jwt(randomUUID(), now),
    ]) assert.equal((await call("/staff/projects", { access: jwt })).status, 401);
    provider.banned = true;
    assert.equal((await call("/staff/projects", { access })).status, 401);
    provider.banned = false;
    provider.verified = false;
    assert.equal((await call("/staff/projects", { access })).status, 403);
    provider.verified = true;
    await admin.query("UPDATE studio.users SET disabled=true WHERE id=$1", [id]);
    assert.equal((await call("/staff/projects", { access })).status, 401);
    await admin.query("UPDATE studio.users SET disabled=false WHERE id=$1", [id]);
  });

  await t.test("simultaneous refresh consumes one provider token and sign-out revokes local access", async () => {
    await admin.query("UPDATE studio.sessions SET provider_expires_at=now()+interval '5 seconds' WHERE user_id=$1", [id]);
    const before = provider.refreshes;
    const results = await Promise.all([auth("refresh", {}), auth("refresh", {})]);
    assert.deepEqual(results.map(result => result.status), [200, 200]);
    assert.equal(provider.refreshes, before + 1);
    const access = (await data(await auth("access"))).access;
    const response = await auth("sign-out", {});
    assert.equal(response.status, 200);
    assert.equal((await call("/staff/projects", { access })).status, 401);
    capture(jar, response);
  });

  await t.test("email recovery binds PKCE and requires the existing staff factor", async () => {
    const unknown = await auth("recover", { email: "unknown@example.test" });
    const known = await auth("recover", { email });
    assert.equal(unknown.status, known.status);
    assert.deepEqual(await data(unknown), await data(known));
    assert.equal(unknown.headers.getSetCookie().length, known.headers.getSetCookie().length);
    capture(jar, known);
    assert.equal(new URL(provider.pkce!.redirect).origin, site);
    const body = { state: jar.dofida_callback, code: "fixture-email-code" };
    assert.equal((await auth("callback", body, {})).status, 401);
    const callback = await auth("callback", body);
    assert.equal(callback.status, 200);
    assert.equal((await auth("callback", body)).status, 401);
    capture(jar, callback);
    assert.equal((await auth("access")).status, 403);
    assert.equal((await auth("enroll", {})).status, 403);
    assert.equal((await auth("reset-password", { password: "replacement-pass" })).status, 403);
    assert.equal((await auth("challenge", { factorId })).status, 200);
    const verification = await auth("verify", { factorId, challengeId, code: "123456" });
    assert.equal(verification.status, 200);
    capture(jar, verification);
    assert.equal((await auth("access")).status, 403);
    assert.equal((await auth("reset-password", { password: "replacement-pass" })).status, 200);
    assert.equal(provider.passwordUpdates, 1);
    assert.equal((await data(await auth("status"))).signedIn, false);
  });

  if (process.env.DOFIDA_TEST_NEXT === "1") await t.test("Next production build runs same-origin proxy and isolates provider credentials", async () => {
    const web = join(process.cwd(), "apps/web");
    const child: ChildProcess = spawn(process.execPath,
      ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", new URL(site).port],
      {
        cwd: web, stdio: "ignore",
        env: { ...process.env, DOFIDA_PRIVATE_API_URL: base, DOFIDA_SITE_ORIGIN: site,
          DOFIDA_SESSION_BRIDGE_SECRET: bridge, DOFIDA_LOCAL_AUTH_TEST: "1", NEXT_TELEMETRY_DISABLED: "1" },
      });
    try {
      let page: Response | undefined;
      for (let i = 0; i < 80 && !page; i++) {
        page = await fetch(site + "/live").catch(() => undefined);
        if (!page) await delay(100);
      }
      assert(page?.ok);
      assert.match(await page.text(), /Checking your session/);
      const webJar: Jar = {};
      async function webRequest(path: string, body?: object, origin = site) {
        const response = await fetch(site + path, {
          method: body ? "POST" : "GET",
          headers: { "content-type": "application/json", "x-dofida-request": "1", origin,
            cookie: Object.entries(webJar).map(([key, value]) => key + "=" + value).join("; "),
            "x-csrf-token": webJar.dofida_csrf ?? "",
          },
          ...(body && { body: JSON.stringify(body) }),
        });
        capture(webJar, response);
        return response;
      }
      assert.equal((await webRequest("/api/business/me")).status, 401);
      assert.equal((await webRequest("/api/session/sign-up", { email: clientEmail, password })).status, 200);
      assert.equal((await webRequest("/api/business/me")).status, 401);
      const callback = new URL(provider.pkce!.redirect);
      callback.searchParams.set("code", "fixture-email-code");
      const confirmation = await fetch(callback, { redirect: "manual",
        headers: { cookie: "dofida_callback=" + webJar.dofida_callback, "sec-fetch-site": "cross-site" },
      });
      assert.equal(confirmation.status, 303);
      assert.equal(confirmation.headers.get("location"), site + "/live?auth=link-used");
      capture(webJar, confirmation);
      const registered = await data(await webRequest("/api/business/me"));
      assert.equal(registered.role, "customer");
      assert.equal(registered.email, clientEmail);
      assert.equal((await webRequest("/api/business/staff/projects")).status, 403);
      assert.equal((await webRequest("/api/session/sign-out", {})).status, 200);
      // These scenarios share one loopback address in the fixture.
      await admin.query("DELETE FROM studio.rate_buckets WHERE key=$1",
        [digest(config.secret, "write:127.0.0.1")]);
      const { rows: [project] } = await admin.query(`
        WITH customer AS (SELECT id FROM studio.users WHERE supabase_subject=$1),
        org AS (INSERT INTO studio.clients(name) VALUES('Tracking test studio') RETURNING id),
        member AS (INSERT INTO studio.client_members(client_id,user_id,role)
          SELECT org.id,customer.id,'buyer' FROM org,customer),
        quote AS (INSERT INTO studio.quotes(client_id,kind) SELECT id,'initial' FROM org RETURNING id,client_id),
        revision AS (INSERT INTO studio.quote_revisions(quote_id,number,scope,currency,expires_at)
          SELECT id,1,'{}','USD',now()+interval '1 day' FROM quote RETURNING id,quote_id),
        purchase AS (INSERT INTO studio.orders(client_id,buyer_id,quote_revision_id,currency,subtotal_minor,tax_minor,total_minor,policy)
          SELECT quote.client_id,customer.id,revision.id,'USD',100,0,100,'{}' FROM quote,customer,revision RETURNING id,client_id),
        item AS (INSERT INTO studio.order_items(order_id,purpose,quantity,scope,amount_minor)
          SELECT id,'initial',1,'{}',100 FROM purchase RETURNING id,order_id)
        INSERT INTO studio.projects(client_id,order_item_id,title)
        SELECT purchase.client_id,item.id,'Tracking fixture' FROM purchase JOIN item ON item.order_id=purchase.id
        RETURNING id,tracking_reference`, [clientSubject]);
      const credentials = { trackingId: project.tracking_reference, password };
      assert.equal((await webRequest("/api/session/tracking-sign-in", { ...credentials, trackingId: "DF-999999" })).status, 401);
      assert.equal((await webRequest("/api/session/tracking-sign-in", { ...credentials, password: "incorrect" })).status, 401);
      assert.equal((await webRequest("/api/business/projects/" + project.id + "/workspace")).status, 401);
      const start = await fetch(site + "/start");
      assert.equal(start.status, 200);
      assert.match(await start.text(), /Start a project/);
      const scope = {
        mode: "custom", currency: "USD",
        lines: [{ serviceId: "web-motion", output: "Lottie animation", format: "Lottie JSON", quantity: 2 }],
      };
      const scopeReview = await webRequest("/api/scope", scope);
      assert.equal(scopeReview.status, 200);
      assert.equal((await scopeReview.json()).totalUnits, 2);
      assert.equal((await webRequest("/api/scope", { ...scope, lines: [{ ...scope.lines[0], quantity: 0 }] })).status, 422);
      const trackingLogin = await webRequest("/api/session/tracking-sign-in", credentials);
      assert.equal(trackingLogin.status, 200);
      assert.deepEqual(await data(trackingLogin), { projectId: project.id });
      const workspace = await webRequest("/api/business/projects/" + project.id + "/workspace");
      assert.equal(workspace.status, 200);
      assert.equal((await data(workspace)).title, "Tracking fixture");
      assert.equal((await webRequest("/api/session/sign-out", {})).status, 200);
      assert.equal((await webRequest("/api/business/projects/" + project.id + "/workspace")).status, 401);
      assert.equal((await webRequest("/api/session/sign-in", { email, password }, "https://other.example")).status, 403);
      assert.equal((await webRequest("/api/session/sign-in", { email, password })).status, 200);
      assert.equal((await webRequest("/api/business/me")).status, 403);
      assert.equal((await webRequest("/api/session/challenge", { factorId })).status, 200);
      assert.equal((await webRequest("/api/session/verify", { factorId, challengeId, code: "123456" })).status, 200);
      const result = await webRequest("/api/business/me");
      assert.equal(result.status, 200);
      assert.equal(result.headers.get("cache-control"), "private, no-store");
      const body = await result.text();
      assert(body.includes(email));
      assert.doesNotMatch(body, /access_token|refresh_token|provider_envelope|fixture-password/);
      assert.equal((await webRequest("/api/session/access")).status, 404);
      assert.equal((await webRequest("/api/business/internal/session/access")).status, 404);
      assert.equal((await webRequest("/api/session/sign-out", {})).status, 200);
      assert.equal((await webRequest("/api/business/me")).status, 401);
    } finally {
      child.kill();
    }
  });
});

