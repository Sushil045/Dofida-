import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { twoFactor } from "better-auth/plugins";
import { createStagingAuth, resolveStagingCustomer, signInStagingTrackingCustomer } from "../apps/api/src/platform/better-auth-stage.ts";

const origin = "http://localhost:3000";
const database = new DatabaseSync(":memory:");
const options = {
  appName: "Dofida",
  baseURL: origin,
  secret: randomBytes(32).toString("hex"),
  database,
  emailAndPassword: { enabled: true, minPasswordLength: 12, autoSignIn: false },
  plugins: [twoFactor()],
};
const auth = betterAuth(options);
const staging = createStagingAuth({ origin, secret: options.secret, database });
const credentials = {
  email: "portal-check@example.test",
  password: randomBytes(24).toString("hex"),
};

function request(path, body, cookie) {
  return auth.handler(new Request(origin + "/api/auth/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }),
      ...(body !== undefined && { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }));
}

try {
  const migrations = await getMigrations(options);
  await migrations.runMigrations();
  assert.equal((await request("sign-up/email", { ...credentials, name: "Portal check" })).status, 200);
  assert.equal((await request("sign-in/email", { ...credentials, password: "invalid-password" })).status, 401);
  const signedIn = await request("sign-in/email", credentials);
  assert.equal(signedIn.status, 200);
  const cookies = signedIn.headers.getSetCookie();
  assert.ok(cookies.some(cookie => cookie.includes("session_token") && /;\s*HttpOnly/i.test(cookie)));
  const cookie = cookies.map(value => value.split(";")[0]).join("; ");
  const session = await (await request("get-session", undefined, cookie)).json();
  assert.equal(session.user.email, credentials.email);
  const headers = new Headers({ Cookie: cookie });
  let link;
  let lookups = 0;
  const studio = { async query(_sql, parameters) {
    lookups++;
    assert.deepEqual(parameters, [session.user.id, credentials.email]);
    return { rows: link ? [link] : [] };
  } };
  assert.equal(await resolveStagingCustomer(staging, studio, headers), undefined);
  assert.equal(lookups, 0, "Unverified email must never reach the studio identity lookup");
  database.prepare('UPDATE "user" SET "emailVerified" = 1 WHERE id = ?').run(session.user.id);
  assert.equal(await resolveStagingCustomer(staging, studio, headers), undefined);
  link = { user_id: "studio-customer-fixture" };
  assert.deepEqual(await resolveStagingCustomer(staging, studio, headers),
    { userId: link.user_id, providerSessionId: session.session.id });
  let rateCount = 1;
  const tracking = { pool: { async query(sql, parameters) {
    if (sql.includes("rate_buckets")) return { rows: [{ count: rateCount }] };
    if (sql.includes("tracking_login_target")) return {
      rows: parameters[0] === "DF-1234" ? [{ project_id: "fixture-project", email: credentials.email }] : [],
    };
    return studio.query(sql, parameters);
  } } };
  const track = (trackingId, password = credentials.password) =>
    signInStagingTrackingCustomer(staging, tracking, options.secret, { trackingId, password });
  await assert.rejects(track("DF-9999"), { status: 401 });
  await assert.rejects(track("DF-1234", "invalid-password"), { status: 401 });
  const tracked = await track("DF-1234");
  assert.equal(tracked.projectId, "fixture-project");
  assert.equal(tracked.userId, link.user_id);
  assert.ok(tracked.cookies.some(value => value.includes("session_token")));
  link = undefined;
  await assert.rejects(track("DF-1234"), { status: 401 });
  rateCount = 9;
  await assert.rejects(track("DF-1234"), { status: 429 });
  assert.equal((await request("sign-out", {}, cookie)).status, 200);
  assert.equal(await (await request("get-session", undefined, cookie)).json(), null);
  assert.equal(await resolveStagingCustomer(staging, studio, headers), undefined);
  console.log("Better Auth smoke check passed: credentials, tracking ID, rate limiting, identity and revocation.");
} finally {
  database.close();
}
