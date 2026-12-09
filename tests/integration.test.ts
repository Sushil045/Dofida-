import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { migrate } from "../packages/database/migrate.js";
import { Database, type Actor } from "../apps/api/src/platform/database.js";
import { enqueue, runJob } from "../apps/api/src/platform/outbox.js";
import { randomUUID, createHmac } from "node:crypto";
import { buildApp } from "../apps/api/src/app.js";
import { parseConfig } from "../apps/api/src/platform/config.js";
import { digest, unseal } from "../apps/api/src/platform/crypto.js";
import { modelFixture } from "./model-fixture.js";

const credentials = JSON.parse(await readFile(".local/database.json", "utf8"));
const port = process.env.LOCAL_PG_PORT ?? "55432";
export const adminUrl = `postgresql://postgres:${credentials.admin}@127.0.0.1:${port}/studio_test`;
export const apiUrl = `postgresql://studio_api:${credentials.api}@127.0.0.1:${port}/studio_test`;
let admin: pg.Client;
let runtime: Awaited<ReturnType<typeof buildApp>>,
  origin = "";
let orderId = "",
  projectId = "";
let purchaseKey = "", checkoutId = "";
const ownerId = randomUUID(),
  buyerId = randomUUID(),
  otherId = randomUUID(),
  clientId = randomUUID(),
  otherClient = randomUUID();
const ownerToken = randomUUID(),
  buyerToken = randomUUID(),
  otherToken = randomUUID(),
  csrf = randomUUID();
function headers(who: "owner" | "buyer" | "other" = "buyer", key?: string) {
  return {
    "Content-Type": "application/json",
    Cookie:
      "studio=" +
      (who === "owner"
        ? ownerToken
        : who === "buyer"
          ? buyerToken
          : otherToken),
    "X-CSRF-Token": csrf,
    ...(key ? { "Idempotency-Key": key } : {}),
  };
}
async function request(
  path: string,
  method = "GET",
  body?: unknown,
  who: "owner" | "buyer" | "other" = "buyer",
  key?: string,
) {
  const res = await fetch(origin + "/api/v1" + path, {
    method,
    headers: headers(who, key),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, ...((await res.json()) as any) };
}
before(async () => {
  await migrate(adminUrl);
  admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  assert.equal(
    (await admin.query("SELECT current_database() AS name")).rows[0].name,
    "studio_test",
  );
  await admin.query(
    "TRUNCATE studio.inbox,studio.outbox,studio.secure_envelopes CASCADE",
  );
  for (const [id, role, t] of [
    [ownerId, "owner", ownerToken],
    [buyerId, "customer", buyerToken],
    [otherId, "customer", otherToken],
  ]) {
    await admin.query(
      "INSERT INTO studio.users(id,email,role) VALUES($1,$2,$3)",
      [id, id + "@example.test", role],
    );
    await admin.query(
      `INSERT INTO studio.sessions(token_digest,user_id,csrf_digest,mfa,expires_at) VALUES($1,$2,$3,$4,now()+interval '1 hour')`,
      [
        digest(credentials.secret, t!),
        id,
        digest(credentials.secret, csrf),
        role === "owner",
      ],
    );
  }
  for (const [id, uid] of [
    [clientId, buyerId],
    [otherClient, otherId],
  ]) {
    await admin.query("INSERT INTO studio.clients(id) VALUES($1)", [id]);
    await admin.query(
      `INSERT INTO studio.client_members(client_id,user_id,role) VALUES($1,$2,'buyer')`,
      [id, uid],
    );
    await admin.query("INSERT INTO studio.staff_client_members(client_id,user_id) VALUES($1,$2)", [id,ownerId]);
  }
});
after(async () => {
  await runtime?.app.close();
  await runtime?.db.close();
  await admin?.end();
});
beforeEach(async () => {
  await admin.query("DELETE FROM studio.rate_buckets");
});

test("migration creates the domain tables required by the service workflow", async () => {
  for (const name of [
    "users",
    "clients",
    "services",
    "package_revisions",
    "orders",
    "projects",
    "deliverables",
    "versions",
    "assets",
    "tracking_grants",
    "outbox",
    "audit_events",
  ]) {
    const result = await admin.query("SELECT to_regclass($1) AS name", [
      `studio.${name}`,
    ]);
    assert.ok(result.rows[0].name, `Missing ${name}`);
  }
});

test("runtime role cannot perform DDL or change audit history", async () => {
  const api = new pg.Client({ connectionString: apiUrl });
  await api.connect();
  try {
    await assert.rejects(
      api.query("CREATE TABLE studio.unauthorized_test(id int)"),
      /permission denied/,
    );
    await assert.rejects(
      api.query("DELETE FROM studio.audit_events"),
      /permission denied/,
    );
  } finally {
    await api.end();
  }
});

test("outbox deduplicates a durable operation and recovers an expired worker lease", async () => {
  const db = new Database(apiUrl),
    key = randomUUID();
  let id = "";
  try {
    id = await db.tx(undefined, async (tx) => {
      const first = await enqueue(tx, "test", key, {});
      assert.equal(await enqueue(tx, "test", key, {}), first);
      return first;
    });
    await admin.query(
      `UPDATE studio.outbox SET status='processing',leased_until=now()-interval '1 second' WHERE id=$1`,
      [id],
    );
    let handled = 0;
    await runJob(db, async () => {
      handled++;
    });
    assert.equal(handled, 1);
    assert.equal(
      (await admin.query("SELECT status FROM studio.outbox WHERE id=$1", [id]))
        .rows[0].status,
      "complete",
    );
    await runJob(db, async () => {
      handled++;
    });
    assert.equal(handled, 1);
  } finally {
    await db.close();
  }
});

test("HTTP backend serves health and rejects unimplemented private paths without leaking diagnostics", async () => {
  runtime = await buildApp(
    parseConfig({
      NODE_ENV: "test",
      DATABASE_URL: apiUrl,
      TOKEN_SECRET: credentials.secret,
      ENVELOPE_KEY: credentials.envelope,
      RAZORPAY_WEBHOOK_SECRET: credentials.secret,
      RAZORPAY_KEY_ID: "synthetic-razorpay-id",
      RAZORPAY_KEY_SECRET: "synthetic-razorpay-secret",
      CASHFREE_SANDBOX_CLIENT_ID: "synthetic-cashfree-id",
      CASHFREE_SANDBOX_SECRET: "synthetic-cashfree-secret",
      CASHFREE_WEBHOOK_SECRET: credentials.envelope,
    }),
  );
  await runtime.app.listen(0, "127.0.0.1");
  origin = await runtime.app.getUrl();
  assert.equal((await fetch(origin + "/api/v1/health/live")).status, 200);
  assert.equal((await fetch(origin + "/api/v1/health/ready")).status, 200);
  const denied = await fetch(origin + "/api/v1/not-a-route");
  assert.equal(denied.status, 404);
  assert.ok(!(await denied.text()).includes("stack"));
});
test("public services and private project routes are implemented with different access boundaries", async () => {
  const publicResponse = await fetch(origin + "/api/v1/services");
  assert.equal(publicResponse.status, 200);
  const privateResponse = await fetch(
    origin + "/api/v1/projects/" + randomUUID(),
  );
  assert.equal(privateResponse.status, 401);
});

test("unconfigured prices block checkout and client-supplied totals cannot become authoritative", async () => {
  const service = await request(
    "/staff/services",
    "POST",
    {
      slug: "listing-" + randomUUID(),
      title: "Listing design",
      description: "Product listing creative",
      status: "published",
    },
    "owner",
  );
  assert.equal(service.status, 200);
  const pack = await request(
    "/staff/packages",
    "POST",
    {
      serviceId: service.data.id,
      slug: "package-" + randomUUID(),
      title: "Listing package",
      status: "published",
    },
    "owner",
  );
  assert.equal(pack.status, 200);
  const scope = {
    deliverables: [{ title: "Main image", kind: "image" }],
    includedRevisions: 2,
    turnaroundDays: 5,
  };
  const revision = await request(
    "/staff/packages/" + pack.data.id + "/revisions",
    "POST",
    {
      currency: "INR",
      amountMinor: null,
      taxBasisPoints: null,
      scope,
      published: true,
    },
    "owner",
  );
  assert.equal(revision.status, 200);
  const result = await request("/checkout/intents", "POST", {
    packageRevisionId: revision.data.id,
    quantity: 1,
    currency: "INR",
    optionCodes: [],
  });
  assert.equal(result.status, 409);
  assert.equal(result.error.code, "PRICING_NOT_CONFIGURED");
  const tampered = await request("/checkout/intents", "POST", {
    packageRevisionId: revision.data.id,
    quantity: 1,
    currency: "INR",
    optionCodes: [],
    totalMinor: "1",
  });
  assert.equal(tampered.status, 400);
  const zero = await request(
    "/staff/packages/" + pack.data.id + "/revisions", "POST",
    { currency: "INR", amountMinor: "0", taxBasisPoints: 0, scope, published: true },
    "owner",
  );
  assert.equal(zero.status, 200);
  const publicPackage = await request("/packages/" + pack.data.id);
  assert.equal(publicPackage.data.pricing_configured, false);
  assert.equal(publicPackage.data.amount_minor, null);
  const zeroCheckout = await request("/checkout/intents", "POST", {
    packageRevisionId: zero.data.id, quantity: 1, currency: "INR", optionCodes: [],
  });
  assert.equal(zeroCheckout.status, 409);
  assert.equal(zeroCheckout.error.code, "PRICING_NOT_CONFIGURED");

  const billable = await request(
    "/staff/packages/" + pack.data.id + "/revisions", "POST",
    { currency: "INR", amountMinor: "1000", taxBasisPoints: 0, scope, published: true },
    "owner",
  );
  assert.equal(billable.status, 200);
  const input = {
    packageRevisionId: billable.data.id, quantity: 1, currency: "INR", optionCodes: [],
  };
  const unrelated = await request("/checkout/intents", "POST", { ...input, clientId }, "other");
  assert.equal(unrelated.status, 403);
  const checkout = await request("/checkout/intents", "POST", input);
  assert.equal(checkout.status, 200);
  await admin.query("UPDATE studio.packages SET status='paused' WHERE id=$1", [pack.data.id]);
  const withdrawal = await request("/orders", "POST", { intentId: checkout.data.id }, "buyer", randomUUID());
  assert.equal(withdrawal.status, 409);
  assert.equal(withdrawal.error.code, "OFFER_UNAVAILABLE");
});

test("email proof is encrypted at rest, consumed once and creates a revocable cookie session", async () => {
  const email = randomUUID() + "@example.test";
  const challenge = await request("/auth/challenges", "POST", { email });
  assert.equal(challenge.status, 200);
  const message = (
    await admin.query(
      `SELECT e.ciphertext FROM studio.outbox o JOIN studio.secure_envelopes e ON e.id=(o.payload->>'envelopeId')::uuid WHERE o.type='mail' ORDER BY o.created_at DESC LIMIT 1`,
    )
  ).rows[0];
  const mail = unseal<{ proof: string; challengeId: string }>(
    credentials.envelope,
    message.ciphertext,
  );
  assert.ok(mail.proof.length === 6);
  const wrong = await request("/auth/verify", "POST", {
    challengeId: mail.challengeId,
    proof: "badbad",
  });
  assert.equal(wrong.status, 401);
  const verified = await fetch(origin + "/api/v1/auth/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challengeId: mail.challengeId, proof: mail.proof }),
  });
  assert.equal(verified.status, 200);
  assert.match(verified.headers.get("set-cookie") ?? "", /HttpOnly/);
  const replay = await request("/auth/verify", "POST", {
    challengeId: mail.challengeId,
    proof: mail.proof,
  });
  assert.equal(replay.status, 401);
});

test("an idempotent purchase creates one owned project and denies another customer at API and database levels", async () => {
  const service = (
    await request(
      "/staff/services",
      "POST",
      {
        slug: "paid-" + randomUUID(),
        title: "Synthetic test service",
        description: "Development fixture only",
        status: "published",
      },
      "owner",
    )
  ).data;
  const pack = (
    await request(
      "/staff/packages",
      "POST",
      {
        serviceId: service.id,
        slug: "paid-" + randomUUID(),
        title: "Synthetic test package",
        status: "published",
      },
      "owner",
    )
  ).data;
  const rev = (
    await request(
      "/staff/packages/" + pack.id + "/revisions",
      "POST",
      {
        currency: "INR",
        amountMinor: "100000",
        taxBasisPoints: 0,
        scope: {
          deliverables: [{ title: "Main image", kind: "image" }],
          includedRevisions: 2,
          turnaroundDays: 5,
        },
        published: true,
      },
      "owner",
    )
  ).data;
  const intent = (
    await request("/checkout/intents", "POST", {
      packageRevisionId: rev.id,
      quantity: 1,
      currency: "INR",
      optionCodes: [],
    })
  ).data;
  const key = randomUUID();
  purchaseKey = key;
  checkoutId = intent.id;
  const [a, b] = await Promise.all([
    request("/orders", "POST", { intentId: intent.id }, "buyer", key),
    request("/orders", "POST", { intentId: intent.id }, "buyer", key),
  ]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(a.data.id, b.data.id);
  orderId = a.data.id;
  projectId = a.data.projectIds[0];
  assert.equal((await request("/projects/" + projectId)).status, 200);
  assert.equal(
    (await request("/projects/" + projectId, "GET", undefined, "other")).status,
    404,
  );
  const db = new Database(apiUrl);
  try {
    const other: Actor = {
      id: otherId,
      role: "customer",
      mfa: false,
      sessionId: "test",
      authenticatedAt: new Date(),
      csrfDigest: "",
    };
    assert.equal(
      (
        await db.tx(other, (tx) =>
          tx.query("SELECT id FROM studio.projects WHERE id=$1", [projectId]),
        )
      ).rowCount,
      0,
    );
    assert.equal(
      (
        await db.tx(undefined, (tx) =>
          tx.query("SELECT id FROM studio.projects"),
        )
      ).rowCount,
      0,
    );
  } finally {
    await db.close();
  }
});

test("code-only tracking exposes a minimal summary and revocation removes access", async () => {
  assert.ok(projectId);
  const envelope = (
    await admin.query(
      `SELECT e.ciphertext FROM studio.outbox o JOIN studio.secure_envelopes e ON e.id=(o.payload->>'envelopeId')::uuid WHERE o.dedupe_key=$1`,
      ["tracking:" + projectId],
    )
  ).rows[0];
  const mail = unseal<{ trackingCode: string }>(
    credentials.envelope,
    envelope.ciphertext,
  );
  const exchange = await fetch(origin + "/api/v1/tracking/exchange", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: mail.trackingCode }),
  });
  assert.equal(exchange.status, 200);
  const cookies = exchange.headers.get("set-cookie")!.split(";")[0]!;
  const summary = await fetch(origin + "/api/v1/tracking/summary", {
    headers: { Cookie: cookies },
  });
  assert.equal(summary.status, 200);
  const data = ((await summary.json()) as any).data;
  assert.equal(data.progressPercent, null);
  assert.ok(!JSON.stringify(data).includes(projectId));
  for (const key of ["email", "assets", "projectId", "customerId", "filename"])
    assert.ok(!(key in data));
  await admin.query(
    "UPDATE studio.tracking_grants SET revoked_at=now() WHERE project_id=$1",
    [projectId],
  );
  assert.equal(
    (
      await fetch(origin + "/api/v1/tracking/summary", {
        headers: { Cookie: cookies },
      })
    ).status,
    401,
  );
});

test("progress uses activated weights and customers never receive internal updates", async () => {
  const invalid = await request(
    "/staff/projects/" + projectId + "/scope-revisions",
    "POST",
    {
      reason: "Initial plan",
      milestones: [
        {
          title: "Design",
          criteria: "Staff completion",
          weight: 9000,
          deliverableIds: [],
        },
      ],
    },
    "owner",
  );
  assert.equal(invalid.status, 200);
  assert.equal(
    (
      await request(
        "/staff/scope-revisions/" + invalid.data.id + "/activate",
        "POST",
        {},
        "owner",
      )
    ).status,
    422,
  );
  const scope = await request(
    "/staff/projects/" + projectId + "/scope-revisions",
    "POST",
    {
      reason: "Balanced initial plan",
      milestones: [
        {
          title: "Design",
          criteria: "Staff completion",
          weight: 6000,
          deliverableIds: [],
        },
        {
          title: "Review",
          criteria: "Staff completion",
          weight: 4000,
          deliverableIds: [],
        },
      ],
    },
    "owner",
  );
  assert.equal(scope.status, 200);
  assert.equal(
    (
      await request(
        "/staff/scope-revisions/" + scope.data.id + "/activate",
        "POST",
        {},
        "owner",
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/staff/milestones/" + scope.data.milestones[0].id + "/complete",
        "POST",
        {},
        "owner",
      )
    ).status,
    200,
  );
  const progress = await request("/projects/" + projectId);
  assert.equal(progress.data.progress.progressPercent, 60);
  await request(
    "/staff/projects/" + projectId + "/updates",
    "POST",
    { body: "Private internal draft", visibility: "internal", publish: false },
    "owner",
  );
  await request(
    "/staff/projects/" + projectId + "/updates",
    "POST",
    {
      body: "Design preparation completed",
      visibility: "client",
      publish: true,
    },
    "owner",
  );
  const updates = await request("/projects/" + projectId + "/updates");
  assert.ok(!JSON.stringify(updates).includes("Private internal"));
  assert.ok(JSON.stringify(updates).includes("Design preparation"));
  const current = await request("/projects/" + projectId);
  const blocked = await request(
    "/staff/projects/" + projectId + "/transitions",
    "POST",
    {
      status: "queued",
      expectedRevision: current.data.revision,
      reason: "Try to start",
    },
    "owner",
  );
  assert.equal(blocked.status, 409);
  assert.equal(blocked.error.code, "PROJECT_NOT_READY");
});

test("published versions require clean assets, version-specific approval and concurrency-safe revision rounds", async () => {
  const d = (await request("/projects/" + projectId + "/deliverables")).data[0];
  const assetId = randomUUID();
  await admin.query(
    `INSERT INTO studio.assets(id,project_id,owner_id,kind,state,object_key,clean_key,checksum,size_bytes,mime,original_name,metadata) VALUES($1,$2,$3,'image','clean',$4,$5,$6,10,'image/png','synthetic.png','{"width":10,"height":10}')`,
    [
      assetId,
      projectId,
      ownerId,
      "quarantine/" + assetId,
      "clean/" + assetId,
      "a".repeat(64),
    ],
  );
  const v = await request(
    "/staff/deliverables/" + d.id + "/versions",
    "POST",
    {
      expectedRevision: d.revision,
      assets: [
        { assetId, role: "preview" },
        { assetId, role: "final" },
      ],
    },
    "owner",
  );
  assert.equal(v.status, 200);
  const published = await request(
    "/staff/deliverable-versions/" + v.data.id + "/publish",
    "POST",
    { expectedRevision: 1 },
    "owner",
  );
  assert.equal(published.status, 200);
  const approved = await request(
    "/deliverable-versions/" + v.data.id + "/approvals",
    "POST",
    {
      decision: "approved",
      expectedRevision: published.data.revision,
      note: "",
    },
    "buyer",
    randomUUID(),
  );
  assert.equal(approved.status, 200);
  const [roundA, roundB] = await Promise.all([
    request(
      "/projects/" + projectId + "/revision-requests",
      "POST",
      { versionId: v.data.id, body: "One consolidated revision" },
      "buyer",
      randomUUID(),
    ),
    request(
      "/projects/" + projectId + "/revision-requests",
      "POST",
      { versionId: v.data.id, body: "One consolidated revision" },
      "buyer",
      randomUUID(),
    ),
  ]);
  assert.equal(roundA.status, 200);
  assert.equal(roundB.status, 200);
  assert.equal(roundA.data.id, roundB.data.id);
  assert.equal(
    (
      await admin.query(
        "SELECT consumed FROM studio.revision_entitlements WHERE project_id=$1",
        [projectId],
      )
    ).rows[0].consumed,
    1,
  );
  const refreshed = (await request("/projects/" + projectId + "/deliverables"))
    .data[0];
  const newer = await request(
    "/staff/deliverables/" + d.id + "/versions",
    "POST",
    {
      expectedRevision: refreshed.revision,
      assets: [
        { assetId, role: "preview" },
        { assetId, role: "final" },
      ],
    },
    "owner",
  );
  assert.equal(newer.status, 200);
  await request(
    "/staff/deliverable-versions/" + newer.data.id + "/publish",
    "POST",
    { expectedRevision: 1 },
    "owner",
  );
  const gallery = (await request("/projects/" + projectId + "/deliverables"))
    .data[0];
  assert.equal(gallery.review_state, null);
  assert.equal(gallery.work_state, "ready_for_review");
  assert.equal(
    (
      await request(
        "/deliverable-versions/" + v.data.id + "/approvals",
        "POST",
        {
          decision: "approved",
          expectedRevision: approved.data.revision,
          note: "",
        },
        "buyer",
        randomUUID(),
      )
    ).status,
    409,
  );
});

test("signed capture events allocate once and late excess captures remain visible for reconciliation", async () => {
  const obligation = (
    await admin.query(
      "SELECT id FROM studio.payment_obligations WHERE order_id=$1",
      [orderId],
    )
  ).rows[0];
  const ref = "order_test_" + randomUUID();
  await admin.query(
    `INSERT INTO studio.payment_attempts(obligation_id,provider,provider_order_id,status) VALUES($1,'razorpay',$2,'active')`,
    [obligation.id, ref],
  );
  const send = async (id: string, paymentId: string, signature = true) => {
    const raw = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: paymentId,
            order_id: ref,
            amount: 100000,
            currency: "INR",
            status: "captured",
          },
        },
      },
    });
    return fetch(origin + "/api/v1/webhooks/payments/razorpay", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Razorpay-Event-Id": id,
        "X-Razorpay-Signature": signature
          ? createHmac("sha256", credentials.secret).update(raw).digest("hex")
          : "bad",
      },
      body: raw,
    });
  };
  assert.equal((await send(randomUUID(), "pay_fake", false)).status, 401);
  const event = randomUUID(),
    payment = "pay_" + randomUUID();
  const [a, b] = await Promise.all([
    send(event, payment),
    send(event, payment),
  ]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(
    (
      await admin.query(
        "SELECT captured_minor FROM studio.payment_obligations WHERE id=$1",
        [obligation.id],
      )
    ).rows[0].captured_minor,
    "100000",
  );
  assert.equal(
    (
      await admin.query(
        "SELECT count(*)::int AS n FROM studio.payment_captures WHERE provider_payment_id=$1",
        [payment],
      )
    ).rows[0].n,
    1,
  );
  const late = "pay_late_" + randomUUID();
  assert.equal((await send(randomUUID(), late)).status, 200);
  assert.equal(
    (
      await admin.query(
        "SELECT allocated_minor FROM studio.payment_captures WHERE provider_payment_id=$1",
        [late],
      )
    ).rows[0].allocated_minor,
    "0",
  );
  assert.equal(
    (
      await admin.query(
        "SELECT captured_minor FROM studio.payment_obligations WHERE id=$1",
        [obligation.id],
      )
    ).rows[0].captured_minor,
    "100000",
  );
});

async function makeCashfreeTestOrder() {
  const quote = await request("/staff/quotes", "POST", { clientId }, "owner");
  assert.equal(quote.status, 200);
  const rev = await request("/staff/quotes/" + quote.data.id + "/revisions", "POST", {
    scope: { deliverables: [{ title: "Provider fixture", kind: "image" }], includedRevisions: 0, turnaroundDays: 3 },
    currency: "INR", amountMinor: "10000", taxMinor: "0", expiresAt: new Date(Date.now() + 3600000).toISOString(),
  }, "owner");
  assert.equal((await request("/staff/quote-revisions/" + rev.data.id + "/send", "POST", {}, "owner")).status, 200);
  const result = await request("/quotes/" + quote.data.id + "/accept", "POST", { revisionId: rev.data.id }, "buyer", randomUUID());
  assert.equal(result.status, 200);
  return result;
}

test("F15 Cashfree sandbox checkout is server-priced and verified captures allocate once", async () => {
  const order = await makeCashfreeTestOrder();
  const checkout = "/orders/" + order.data.id + "/payment-attempts";
  // F15-03: India-domestic (INR) orders are never offered PayPal, even when requested directly.
  const paypal = await request(checkout, "POST", { provider: "paypal" }, "buyer", randomUUID());
  assert.equal(paypal.status, 422);
  assert.equal(paypal.error.code, "PROVIDER_NOT_ELIGIBLE");
  assert.equal((await admin.query("SELECT count(*)::int n FROM studio.payment_attempts a JOIN studio.payment_obligations o ON o.id=a.obligation_id WHERE o.order_id=$1", [order.data.id])).rows[0].n, 0);
  const originalFetch = globalThis.fetch;
  let providerCalls = 0;
  let providerOrder = "";
  let requestKey: string | null = null;
  let timeout = false;
  let recoverOrder = "";
  const paymentBase = 9007199254740992n + BigInt("0x" + randomUUID().replaceAll("-", "").slice(0, 13)) * 10n;
  const paymentId = (offset: number) => String(paymentBase + BigInt(offset));
  globalThis.fetch = async (url, init) => {
    if (recoverOrder && String(url) === "https://sandbox.cashfree.com/pg/orders/" + recoverOrder) {
      return Response.json({ order_id: recoverOrder, order_amount: 100, order_currency: "INR", order_status: "PAID" });
    }
    if (recoverOrder && String(url) === "https://sandbox.cashfree.com/pg/orders/" + recoverOrder + "/payments") {
      return Response.json([{ cf_payment_id: paymentId(6), order_id: recoverOrder, payment_currency: "INR",
        payment_amount: 100, payment_status: "SUCCESS", is_captured: true }]);
    }
    if (String(url) !== "https://sandbox.cashfree.com/pg/orders") return originalFetch(url, init);
    providerCalls++;
    if (timeout) throw new Error("Synthetic provider timeout");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.order_amount, 100);
    assert.equal(body.order_currency, "INR");
    providerOrder = body.order_id;
    requestKey = new Headers(init?.headers).get("x-idempotency-key");
    return Response.json({ order_id: providerOrder, order_amount: 100, order_currency: "INR",
      order_status: "ACTIVE", payment_session_id: "session_synthetic_fixture" });
  };
  try {
    const key = randomUUID();
    const input = { customerPhone: "9999999999" };
    assert.equal(providerCalls, 0);
    assert.equal((await request(checkout, "POST", { ...input, amountMinor: "1" }, "buyer", key)).status, 400);
    const opened = await request(checkout, "POST", input, "buyer", key);
    assert.equal(opened.status, 200);
    assert.equal(opened.data.checkout_session, "session_synthetic_fixture");
    assert.equal(requestKey, opened.data.id);
    assert.equal((await request(checkout, "POST", input, "buyer", key)).data.id, opened.data.id);
    assert.equal(providerCalls, 1);
    const blocked = await request(checkout, "POST", { provider: "razorpay" }, "buyer", randomUUID());
    assert.equal(blocked.error.code, "PAYMENT_RECONCILIATION_REQUIRED");
    const obligation = async () => (await request("/orders/" + order.data.id)).data.obligations[0];
    const send = async (type: string, state: string, paymentId: string, amount = "100.00", valid = true, ref = providerOrder) => {
      const timestamp = String(Date.now());
      const raw = `{"type":"${type}","data":{"order":{"order_id":"${ref}","order_amount":${amount},"order_currency":"INR"},"payment":{"cf_payment_id":${paymentId},"payment_status":"${state}","payment_amount":${amount},"payment_currency":"INR"}}}`;
      return originalFetch(origin + "/api/v1/webhooks/payments/cashfree", {
        method: "POST", headers: { "Content-Type": "application/json", "X-Webhook-Timestamp": timestamp,
          "X-Webhook-Signature": valid ? createHmac("sha256", credentials.envelope).update(timestamp).update(raw).digest("base64") : "bad" },
        body: raw,
      });
    };
    assert.equal((await send("PAYMENT_SUCCESS_WEBHOOK", "SUCCESS", paymentId(0), "100.00", false)).status, 401);
    assert.equal((await send("PAYMENT_SUCCESS_WEBHOOK", "SUCCESS", paymentId(1), "99.99")).status, 200);
    assert.equal((await send("PAYMENT_SUCCESS_WEBHOOK", "SUCCESS", paymentId(2), "100.00", true, "unmapped")).status, 200);
    assert.equal((await send("PAYMENT_FAILED_WEBHOOK", "FAILED", paymentId(3))).status, 200);
    assert.equal((await obligation()).status, "pending");
    const success = () => send("PAYMENT_SUCCESS_WEBHOOK", "SUCCESS", paymentId(4));
    assert.deepEqual((await Promise.all([success(), success()])).map(result => result.status), [200, 200]);
    assert.equal((await send("PAYMENT_FAILED_WEBHOOK", "FAILED", paymentId(5))).status, 200);
    assert.equal((await obligation()).status, "satisfied");
    const { rows: [allocation] } = await admin.query(`SELECT count(*)::int AS allocations, sum(al.amount_minor)::text AS total
      FROM studio.capture_allocations al JOIN studio.payment_captures c ON c.id=al.capture_id
      WHERE c.provider='cashfree' AND al.obligation_id=$1`, [(await obligation()).id]);
    assert.deepEqual(allocation, { allocations: 1, total: "10000" });
    const uncertain = await makeCashfreeTestOrder();
    const uncertainCheckout = "/orders/" + uncertain.data.id + "/payment-attempts";
    timeout = true;
    const uncertainKey = randomUUID();
    const first = await request(uncertainCheckout, "POST", input, "buyer", uncertainKey);
    assert.equal(first.data.status, "unknown");
    assert.equal((await request(uncertainCheckout, "POST", input, "buyer", uncertainKey)).data.id, first.data.id);
    assert.equal((await request(uncertainCheckout, "POST", { provider: "razorpay" }, "buyer", randomUUID())).error.code,
      "PAYMENT_RECONCILIATION_REQUIRED");
    assert.equal(providerCalls, 2);
    recoverOrder = first.data.provider_order_id;
    const recovered = await request("/staff/payment-attempts/" + first.data.id + "/reconcile", "POST", {}, "owner");
    assert.equal(recovered.status, 200);
    assert.equal(recovered.data.reconciled, true);
    assert.equal((await request("/orders/" + uncertain.data.id)).data.obligations[0].status, "satisfied");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("F15 Cashfree fallback waits for remote closure without a charge", async t => {
  const expired = await makeCashfreeTestOrder();
  const expiredCheckout = `/orders/${expired.data.id}/payment-attempts`;
  const originalFetch = globalThis.fetch;
  let recoverOrder = "", recoverStatus = "TERMINATION_REQUESTED", recoverPaymentStatus = "FAILED", fallbackCalls = 0;
  t.mock.method(globalThis,"fetch",async (url: string, init?: RequestInit) => {
    if (url === "https://sandbox.cashfree.com/pg/orders") throw new Error("Synthetic provider timeout");
    const lookup = "https://sandbox.cashfree.com/pg/orders/"+recoverOrder;
    if (url === lookup) return Response.json({order_id:recoverOrder,order_amount:100,order_currency:"INR",order_status:recoverStatus});
    if (url === lookup+"/payments") return Response.json([{cf_payment_id:"1002",order_id:recoverOrder,payment_currency:"INR",
      payment_amount:100,payment_status:recoverPaymentStatus,is_captured:false}]);
    if (url === "https://api.razorpay.com/v1/orders") {
      fallbackCalls++;
      return Response.json({id:"order_fallback_"+randomUUID(),...JSON.parse(String(init?.body))});
    }
    return originalFetch(url,init);
  });
  const lostResponse = await request(expiredCheckout,"POST",{customerPhone:"9999999999"},"buyer",randomUUID());
  assert.equal(lostResponse.data.status,"unknown");
  recoverOrder = lostResponse.data.provider_order_id;
  const reconcilePath = `/staff/payment-attempts/${lostResponse.data.id}/reconcile`;
  const fallback = () => request(expiredCheckout,"POST",{provider:"razorpay"},"buyer",randomUUID());
  assert.equal((await request(reconcilePath,"POST",{},"owner")).data.requiresManualReconciliation,true);
  recoverStatus = "EXPIRED";
  recoverPaymentStatus = "PENDING";
  assert.equal((await request(reconcilePath,"POST",{},"owner")).data.requiresManualReconciliation,true);
  assert.equal((await fallback()).error.code,"PAYMENT_RECONCILIATION_REQUIRED");
  assert.equal(fallbackCalls,0);
  recoverPaymentStatus = "FAILED";
  const closed = await request(reconcilePath,"POST",{},"owner");
  assert.deepEqual(closed.data,{reconciled:true,closedWithoutCharge:true});
  assert.equal((await fallback()).data.status,"active");
  assert.equal(fallbackCalls,1);
  assert.equal((await admin.query("SELECT status FROM studio.payment_attempts WHERE id=$1",[lostResponse.data.id])).rows[0].status,"cancelled");
});

test("revoked buyer access cannot replay a cached purchase or read financial rows", async () => {
  await admin.query("UPDATE studio.client_members SET role='viewer' WHERE client_id=$1 AND user_id=$2", [clientId,buyerId]);
  try {
    assert.equal((await request('/projects/'+projectId)).status,200);
    assert.equal((await request('/orders/'+orderId)).status,404);
    const replay=await request('/orders','POST',{intentId:checkoutId},'buyer',purchaseKey);
    assert.ok([403,404].includes(replay.status), 'Cached purchase must recheck buyer access');
    const db=new Database(apiUrl);
    try { const a:Actor={id:buyerId,role:'customer',mfa:false,sessionId:'test',authenticatedAt:new Date(),csrfDigest:''};
      assert.equal((await db.tx(a,tx=>tx.query('SELECT id FROM studio.orders WHERE id=$1',[orderId]))).rowCount,0);
    } finally {await db.close();}
  } finally {await admin.query("UPDATE studio.client_members SET role='buyer' WHERE client_id=$1 AND user_id=$2",[clientId,buyerId]);}
});

test("project-scoped sessions cannot replay an account purchase", async () => {
  const scopedToken=randomUUID();
  await admin.query(`INSERT INTO studio.sessions(token_digest,user_id,csrf_digest,project_id,expires_at) VALUES($1,$2,$3,$4,now()+interval '10 minutes')`,[digest(credentials.secret,scopedToken),buyerId,digest(credentials.secret,csrf),projectId]);
  const response=await fetch(origin+'/api/v1/orders',{method:'POST',headers:{...headers('buyer',purchaseKey),Cookie:'studio='+scopedToken},body:JSON.stringify({intentId:checkoutId})});
  assert.equal(response.status,403);
});

test("cached client approval still requires current approval membership", async()=>{
  const v=(await admin.query(`SELECT v.id,v.revision FROM studio.versions v JOIN studio.deliverables d ON d.id=v.deliverable_id WHERE v.project_id=$1 AND published_at IS NOT NULL ORDER BY v.number DESC LIMIT 1`,[projectId])).rows[0];
  const key=randomUUID(),body={decision:'approved',expectedRevision:v.revision,note:''};
  assert.equal((await request('/deliverable-versions/'+v.id+'/approvals','POST',body,'buyer',key)).status,200);
  await admin.query("UPDATE studio.client_members SET role='viewer' WHERE client_id=$1 AND user_id=$2",[clientId,buyerId]);
  try {assert.equal((await request('/deliverable-versions/'+v.id+'/approvals','POST',body,'buyer',key)).status,403);}
  finally {await admin.query("UPDATE studio.client_members SET role='buyer' WHERE client_id=$1 AND user_id=$2",[clientId,buyerId]);}
});

function sendRazorpayDispute(paymentId: string, disputeId: string, state: 'created' | 'lost' | 'won', eventTime: number, amount: number) {
  const raw = JSON.stringify({
    event: `payment.dispute.${state}`, created_at: eventTime,
    payload: {dispute:{entity:{id:disputeId,entity:'dispute',payment_id:paymentId,amount,currency:'INR',status:state==='created'?'open':state}}},
  });
  return fetch(origin+'/api/v1/webhooks/payments/razorpay',{
    method:'POST', headers:{'Content-Type':'application/json','X-Razorpay-Event-Id':randomUUID(),
      'X-Razorpay-Signature':createHmac('sha256',credentials.secret).update(raw).digest('hex')}, body:raw,
  });
}

test('F14 signed refunds and disputes cannot debit the same allocation twice',async()=>{
  const capture=(await admin.query(`SELECT c.* FROM studio.payment_captures c JOIN studio.payment_attempts a ON a.id=c.attempt_id JOIN studio.payment_obligations o ON o.id=a.obligation_id WHERE o.order_id=$1 AND c.allocated_minor>0`,[orderId])).rows[0];
  const ref='rfnd_'+randomUUID(), refund=(await admin.query(`INSERT INTO studio.refunds(capture_id,amount_minor,status,provider_ref) VALUES($1,1000,'unknown',$2) RETURNING id`,[capture.id,ref])).rows[0];
  const send=async(amount:number,paymentId:string)=>{const raw=JSON.stringify({event:'refund.processed',payload:{refund:{entity:{id:ref,entity:'refund',receipt:refund.id,payment_id:paymentId,amount,currency:'INR',status:'processed'}}}});return fetch(origin+'/api/v1/webhooks/payments/razorpay',{method:'POST',headers:{'Content-Type':'application/json','X-Razorpay-Event-Id':randomUUID(),'X-Razorpay-Signature':createHmac('sha256',credentials.secret).update(raw).digest('hex')},body:raw});};
  assert.equal((await send(999,capture.provider_payment_id)).status,400);
  assert.equal((await send(1000,'pay_wrong')).status,400);
  assert.equal((await admin.query('SELECT status FROM studio.refunds WHERE id=$1',[refund.id])).rows[0].status,'unknown');
  const dispute = 'disp_'+randomUUID();
  const lost = () => sendRazorpayDispute(capture.provider_payment_id,dispute,'lost',1002,1000);
  const concurrent = await Promise.all([
    send(1000,capture.provider_payment_id),
    send(1000,capture.provider_payment_id),
    lost(),
    lost(),
  ]);
  assert.deepEqual(concurrent.map(response => response.status), [200, 200, 200, 200]);
  assert.equal((await sendRazorpayDispute(capture.provider_payment_id,dispute,'won',1001,1000)).status,200);
  assert.equal((await admin.query("SELECT count(*)::int AS count FROM studio.audit_events WHERE action='refund.completed' AND target_id=$1",
    [refund.id])).rows[0].count, 1);
  const { rows: [after] } = await admin.query('SELECT refunded_minor,allocated_minor,dispute_hold FROM studio.payment_captures WHERE id=$1',[capture.id]);
  assert.deepEqual(after,{refunded_minor:'1000',allocated_minor:capture.allocated_minor,dispute_hold:true});
  const {rows:[evidence]} = await admin.query("SELECT status FROM studio.razorpay_disputes WHERE provider_dispute_id=$1",[dispute]);
  assert.equal(evidence.status,'lost');
  assert.equal((await request(`/staff/payments/${capture.id}/refunds`,'POST',{amountMinor:'1',reason:'Synthetic overlap'},'owner',randomUUID())).error.code,'PAYMENT_DISPUTED');
});

test("F20 refunds require independent review, retain evidence, and respect revoked access", async t => {
  const { PaymentGateway } = await import('../packages/integrations/payments.js');
  const { rows: [capture] } = await admin.query(`
    INSERT INTO studio.payment_captures(attempt_id,provider,provider_payment_id,amount_minor,currency)
    SELECT a.id,'razorpay',$2,500,'INR' FROM studio.payment_attempts a
    JOIN studio.payment_obligations o ON o.id=a.obligation_id
    WHERE o.order_id=$1 AND a.provider='razorpay' AND a.status='captured' LIMIT 1 RETURNING id,provider_payment_id`,
    [orderId, `pay_${randomUUID()}`]);
  assert.ok(capture);
  const reviewer = randomUUID(), token = randomUUID();
  await admin.query("INSERT INTO studio.users(id,email,role) VALUES($1,$2,'finance')",[reviewer, reviewer+'@example.test']);
  await admin.query("INSERT INTO studio.staff_client_members(client_id,user_id) VALUES($1,$2)",[clientId, reviewer]);
  await admin.query(`INSERT INTO studio.sessions(token_digest,user_id,csrf_digest,mfa,expires_at)
    VALUES($1,$2,$3,true,now()+interval '1 hour')`,[digest(credentials.secret,token), reviewer, digest(credentials.secret,csrf)]);
  const gateway = t.mock.method(PaymentGateway.prototype, 'refund', async (paymentId: string, amount: string, receipt: string) => {
    assert.equal(paymentId, capture.provider_payment_id);
    return {id:`rfnd_${receipt}`,payment_id:paymentId,receipt,amount:Number(amount),currency:'INR',status:'processed'};
  });
  const path = `/staff/payments/${capture.id}/refunds`;
  const body = {amountMinor:'500', reason:'Synthetic duplicate charge report'};
  const key = randomUUID();
  const created = await request(path, 'POST', body, 'owner', key);
  assert.equal(created.status, 200);
  assert.equal(created.data.status, 'awaiting_review');
  assert.equal((await request(path, 'POST', body, 'owner', key)).data.id, created.data.id);
  assert.equal((await request(path, 'POST', body, 'owner', randomUUID())).error.code, 'REFUND_LIMIT');
  const detailsPath = `/staff/refunds/${created.data.id}`;
  const reviewPath = detailsPath + '/review';
  const approve = {decision:'approve', reason:'Synthetic capture evidence verified'};
  assert.equal((await request(reviewPath,'POST',approve,'owner',randomUUID())).error.code, 'REFUND_SELF_REVIEW');
  const review = async (target: string, decision: typeof approve, idempotencyKey: string) => {
    const response = await fetch(origin+`/api/v1${target}`, {
      method:'POST', headers:{...headers('owner',idempotencyKey), Cookie:`studio=${token}`}, body:JSON.stringify(decision),
    });
    return {status: response.status, ...await response.json()};
  };
  const readReview = () => fetch(origin+`/api/v1${detailsPath}`, {headers:{...headers('owner'), Cookie:`studio=${token}`}});
  const details = await readReview();
  assert.equal(details.status,200);
  assert.equal((await details.json()).data.request_reason,body.reason);
  assert.equal((await request(detailsPath)).status,403);
  await admin.query('UPDATE studio.staff_client_members SET revoked_at=now() WHERE client_id=$1 AND user_id=$2',[clientId,reviewer]);
  assert.equal((await readReview()).status,404);
  assert.equal((await review(reviewPath,approve,randomUUID())).status,404);
  assert.equal(gateway.mock.callCount(),0);
  await admin.query('UPDATE studio.staff_client_members SET revoked_at=NULL WHERE client_id=$1 AND user_id=$2',[clientId,reviewer]);
  const decline = await review(reviewPath,{decision:'decline',reason:'Synthetic evidence incomplete'},randomUUID());
  assert.equal(decline.status,200);
  assert.equal(decline.data.status,'declined');
  assert.equal((await request(path, 'POST', body, 'owner', key)).data.status, 'declined');
  assert.equal(gateway.mock.callCount(),0);
  const replacement = await request(path,'POST',body,'owner',randomUUID());
  assert.equal(replacement.status,200);
  const replacementReview = `/staff/refunds/${replacement.data.id}/review`;
  const reviewKey = randomUUID();
  const approvals = await Promise.all([review(replacementReview,approve,reviewKey),review(replacementReview,approve,reviewKey)]);
  assert.deepEqual(approvals.map(result => result.status), [200,200]);
  assert.equal(gateway.mock.callCount(),1);
  assert.equal((await review(replacementReview,approve,reviewKey)).data.status,'succeeded');
  const {rows: evidence} = await admin.query(`SELECT actor_id,action,summary FROM studio.audit_events
    WHERE target_id=$1 ORDER BY id`,[replacement.data.id]);
  assert.deepEqual(evidence.map(row => [row.actor_id,row.action,row.summary.reason]), [
    [ownerId,'refund.requested',body.reason], [reviewer,'refund.approved',approve.reason], [null,'refund.completed',undefined],
  ]);
  assert.equal((await admin.query('SELECT refunded_minor FROM studio.payment_captures WHERE id=$1',[capture.id])).rows[0].refunded_minor,'500');
});

test('duplicate catalog slugs return a safe conflict instead of an infrastructure error',async()=>{
  const body={slug:'unique-'+randomUUID(),title:'Unique service',description:'Synthetic test',status:'draft'};
  assert.equal((await request('/staff/services','POST',body,'owner')).status,200);
  const duplicate=await request('/staff/services','POST',body,'owner');
  assert.equal(duplicate.status,409);
  assert.ok(!JSON.stringify(duplicate).includes('services_slug_key'));
});

test('private upload sessions reject another customer and prevent overwriting quarantined bytes',async()=>{
  const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
  const {createHash}=await import('node:crypto');
  const body={kind:'image',fileName:'customer.png',mime:'image/png',sizeBytes:bytes.length,checksum:createHash('sha256').update(bytes).digest('hex')};
  assert.equal((await request('/projects/'+projectId+'/uploads','POST',body,'other')).status,404);
  const upload=await request('/projects/'+projectId+'/uploads','POST',body);
  assert.equal(upload.status,200);
  const send=()=>fetch(origin+upload.data.upload.path,{method:'PUT',headers:upload.data.upload.headers,body:bytes});
  assert.equal((await send()).status,200);
  assert.equal((await send()).status,409);
  assert.equal((await request('/uploads/'+upload.data.id+'/complete','POST',{})).status,200);
  assert.equal((await admin.query('SELECT state FROM studio.assets WHERE id=$1',[upload.data.assetId])).rows[0].state,'quarantined');
  assert.equal((await request('/assets/'+upload.data.assetId+'/downloads','POST',{variant:'original'})).status,409);
});

test('media processing verifies actual bytes, rejects infected files and creates safe previews only after scanning',async(t)=>{
  const modulePath='../apps/worker/src/media.js';const worker=await import(modulePath).catch(()=>null);
  assert.ok(worker?.processAsset,'A real media processor must exist');
  const {Storage}=await import('../packages/integrations/storage.js');
  const {default:sharp}=await import('sharp');
  const bytes=await sharp({create:{width:8,height:8,channels:3,background:'#7040cc'}}).png().toBuffer();
  const {createHash}=await import('node:crypto');
  const checksum=createHash('sha256').update(bytes).digest('hex');
  const storage=new Storage(runtime.registry.config);
  const uploadPath = `/projects/${projectId}/uploads`;
  const unsupported = await request(uploadPath, 'POST', {
    kind: 'image', fileName: 'unsupported.svg', mime: 'image/svg+xml', sizeBytes: bytes.length, checksum,
  }, 'owner');
  assert.equal(unsupported.status, 422);
  assert.equal(unsupported.error.code, 'UNSUPPORTED_MEDIA');
  const oversized = await request(uploadPath, 'POST', {
    kind: 'model', fileName: 'oversized.glb', mime: 'model/gltf-binary', sizeBytes: 8 * 1024 * 1024 + 1, checksum,
  }, 'owner');
  assert.equal(oversized.status, 413);
  assert.equal(oversized.error.code, 'MODEL_PREVIEW_LIMIT');
  const workerDb=new Database(`postgresql://studio_worker:${credentials.worker}@127.0.0.1:${port}/studio_test`);
  t.after(()=>workerDb.close());
  const create=async(mime='image/png')=>{
    const id=randomUUID(),key='quarantine/'+projectId+'/'+id;
    await storage.put(key,bytes,mime);
    await admin.query(`INSERT INTO studio.assets(id,project_id,owner_id,kind,state,object_key,size_bytes,mime,original_name,checksum,storage_version) VALUES($1,$2,$3,'image','quarantined',$4,$5,$6,'safe.png',$7,'local-immutable')`,[id,projectId,buyerId,key,bytes.length,mime,checksum]);
    return {assetId:id,projectId};
  };
  const good=await create();
  await worker.processAsset(workerDb,storage,{scan:async()=> 'clean'},runtime.registry.config,good);
  assert.equal((await admin.query('SELECT state FROM studio.assets WHERE id=$1',[good.assetId])).rows[0].state,'clean');
  assert.equal((await admin.query("SELECT count(*)::int n FROM studio.asset_variants WHERE asset_id=$1 AND kind='preview'",[good.assetId])).rows[0].n,1);
  const infected=await create();await worker.processAsset(workerDb,storage,{scan:async()=> 'infected'},runtime.registry.config,infected);
  assert.equal((await admin.query('SELECT state,clean_key FROM studio.assets WHERE id=$1',[infected.assetId])).rows[0].state,'rejected');
  assert.equal((await admin.query('SELECT count(*)::int n FROM studio.asset_variants WHERE asset_id=$1',[infected.assetId])).rows[0].n,0);
  const disguised=await create('image/jpeg');await worker.processAsset(workerDb,storage,{scan:async()=> 'clean'},runtime.registry.config,disguised);
  assert.equal((await admin.query('SELECT state FROM studio.assets WHERE id=$1',[disguised.assetId])).rows[0].state,'rejected');
  const noScanner=await create();await assert.rejects(worker.processAsset(workerDb,storage,{scan:async()=>{throw Error('Scanner unavailable');}},runtime.registry.config,noScanner));
  assert.notEqual((await admin.query('SELECT state FROM studio.assets WHERE id=$1',[noScanner.assetId])).rows[0].state,'clean');
  // F10-02: decompression bombs, archive bombs and hung converters fail safely (never clean, no preview).
  const createWith=async(content:Buffer,mime:string,kind:'image'|'archive'|'video')=>{
    const id=randomUUID(),key='quarantine/'+projectId+'/'+id,hash=createHash('sha256').update(content).digest('hex');
    await storage.put(key,content,mime);
    await admin.query(`INSERT INTO studio.assets(id,project_id,owner_id,kind,state,object_key,size_bytes,mime,original_name,checksum,storage_version) VALUES($1,$2,$3,$4,'quarantined',$5,$6,$7,'fixture',$8,'local-immutable')`,[id,projectId,buyerId,kind,key,content.length,mime,hash]);
    return {assetId:id,projectId};
  };
  const stateOf=async(id:string)=>(await admin.query("SELECT a.state,(SELECT count(*)::int FROM studio.asset_variants v WHERE v.asset_id=a.id) AS previews FROM studio.assets a WHERE a.id=$1",[id])).rows[0];
  const pixelBomb=await sharp({create:{width:9000,height:9000,channels:3,background:'#ffffff'}}).png({compressionLevel:9}).toBuffer();
  assert.ok(pixelBomb.length<2*1024*1024,'fixture expands from a small file');
  const bomb=await createWith(pixelBomb,'image/png','image');
  await worker.processAsset(workerDb,storage,{scan:async()=> 'clean'},runtime.registry.config,bomb);
  assert.deepEqual(await stateOf(bomb.assetId),{state:'rejected',previews:0});
  const {crc32}=await import('node:zlib');
  const inner=Buffer.alloc(64,0x41),name=Buffer.from('nested.zip');
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt32LE(crc32(inner),14);local.writeUInt32LE(inner.length,18);local.writeUInt32LE(inner.length,22);local.writeUInt16LE(name.length,26);
  const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt32LE(crc32(inner),16);central.writeUInt32LE(inner.length,20);central.writeUInt32LE(inner.length,24);central.writeUInt16LE(name.length,28);
  const body=Buffer.concat([local,name,inner]),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(central.length+name.length,12);end.writeUInt32LE(body.length,16);
  const archive=await createWith(Buffer.concat([body,central,name,end]),'application/zip','archive');
  const scanner=new worker.ClamScanner({...runtime.registry.config,scanCommand:'synthetic-clamscan'},async()=>{
    throw Object.assign(new Error('synthetic archive bomb'),{code:1,stdout:'input: Heuristics.Limits.Exceeded.MaxRecursion FOUND'});
  });
  await worker.processAsset(workerDb,storage,scanner,runtime.registry.config,archive);
  assert.deepEqual(await stateOf(archive.assetId),{state:'rejected',previews:0});
  const mp4=Buffer.concat([Buffer.from([0,0,0,0x18]),Buffer.from('ftypmp42'),Buffer.alloc(4),Buffer.from('mp42isom'),Buffer.alloc(32)]);
  const video=await createWith(mp4,'video/mp4','video');
  let timeouts:number[]=[];
  const hung=async(_c:string,_a:string[],options:{timeout?:number})=>{timeouts.push(options.timeout??0);throw Object.assign(new Error('converter timed out'),{killed:true,signal:'SIGTERM',code:null});};
  await assert.rejects(worker.processAsset(workerDb,storage,{scan:async()=> 'clean'},{...runtime.registry.config,ffmpegCommand:'ffmpeg',ffprobeCommand:'ffprobe'},video,hung));
  assert.deepEqual(timeouts,[120000]);
  assert.deepEqual(await stateOf(video.assetId),{state:'failed',previews:0});
  const makeModel=async (content:Buffer)=>{
    const hash=createHash('sha256').update(content).digest('hex');
    const upload=await request('/projects/'+projectId+'/uploads','POST',{
      kind:'model',fileName:'fixture.glb',mime:'model/gltf-binary',sizeBytes:content.length,checksum:hash,
    },'owner');
    assert.equal(upload.status,200);
    const written=await fetch(origin+upload.data.upload.path,{method:'PUT',headers:upload.data.upload.headers,body:new Uint8Array(content)});
    assert.equal(written.status,200);
    assert.equal((await request('/uploads/'+upload.data.id+'/complete','POST',{},'owner')).status,200);
    const job={projectId,assetId:upload.data.assetId};
    await worker.processAsset(workerDb,storage,{scan:async()=> 'clean'},runtime.registry.config,job);
    const { rows: [asset] } = await admin.query("SELECT state,clean_key FROM studio.assets WHERE id=$1", [job.assetId]);
    if (asset.state === "clean") {
      const replay = await fetch(origin+upload.data.upload.path, {
        method:"PUT", headers:upload.data.upload.headers, body:new Uint8Array(content),
      });
      assert.equal(replay.status, 401);
      assert.equal((await replay.json()).error.code, "UPLOAD_EXPIRED");
      assert.equal((await storage.head(asset.clean_key)).checksum, hash);
    }
    return job.assetId;
  };
  const model=await makeModel(modelFixture());
  const {rows:[variant]}=await admin.query("SELECT key,metadata FROM studio.asset_variants WHERE asset_id=$1 AND kind='preview'",[model]);
  assert.match(variant.key,/\.glb$/);
  assert.equal(variant.metadata.mime,'model/gltf-binary');
  const ticket=await request('/assets/'+model+'/downloads','POST',{variant:'preview'},'owner');
  assert.equal(ticket.status,200);
  assert.match(ticket.data.previewNotice,/can be saved/);
  const derivative=await fetch(origin+ticket.data.path,{headers:headers('owner')});
  assert.equal(derivative.status,200);
  assert.doesNotMatch(Buffer.from(await derivative.arrayBuffer()).toString(),/Fixture name/);
  assert.equal((await request('/assets/'+model+'/downloads','POST',{variant:'original'},'buyer')).status,404);
  const invalid=await makeModel(modelFixture({images:[{uri:'https://example.invalid/texture.png'}]}));
  assert.equal((await admin.query("SELECT state FROM studio.assets WHERE id=$1",[invalid])).rows[0].state,'rejected');
});

test('a stale worker cannot complete a job claimed by a newer attempt',async()=>{
  await admin.query("UPDATE studio.outbox SET next_at=now()+interval '1 day' WHERE status='pending'");
  const key=randomUUID();const id=await runtime.db.tx(undefined,tx=>enqueue(tx,'lease-test',key,{}));
  await runJob(runtime.db,async job=>{assert.equal(job.id,id);await admin.query("UPDATE studio.outbox SET attempts=attempts+1,leased_until=now()+interval '2 minutes' WHERE id=$1",[id]);});
  assert.equal((await admin.query('SELECT status FROM studio.outbox WHERE id=$1',[id])).rows[0].status,'processing');
  assert.equal((await admin.query('SELECT count(*)::int n FROM studio.inbox WHERE event_id=$1',[id])).rows[0].n,0);
  await admin.query("UPDATE studio.outbox SET status='complete' WHERE id=$1",[id]);
});

test("F24 reports expose only scoped aggregates and expire exported snapshots",async()=>{
  async function addQuotedOrder(organization:string,buyer:"buyer"|"other",currency:string,amountMinor:string){
    const q=await request("/staff/quotes","POST",{clientId:organization},"owner");
    assert.equal(q.status,200);
    const revision=await request("/staff/quotes/"+q.data.id+"/revisions","POST",{
      scope:{deliverables:[{title:"Financial reporting fixture",kind:"image"}],includedRevisions:0,turnaroundDays:3},
      currency,amountMinor,taxMinor:"0",expiresAt:new Date(Date.now()+3600000).toISOString(),
    },"owner");
    assert.equal(revision.status,200);
    assert.equal((await request("/staff/quote-revisions/"+revision.data.id+"/send","POST",{},"owner")).status,200);
    assert.equal((await request("/quotes/"+q.data.id+"/accept","POST",{revisionId:revision.data.id},buyer,randomUUID())).status,200);
  }
  await addQuotedOrder(clientId,"buyer","USD","3127");
  await addQuotedOrder(otherClient,"other","USD","8645");
  const range={from:"2026-01-01",until:"2026-04-01"};
  const today=new Date();
  range.from=new Date(today.getTime()-2*86400000).toISOString().slice(0,10);
  range.until=new Date(today.getTime()+2*86400000).toISOString().slice(0,10);
  const base="/staff/organizations/"+clientId;
  const params=new URLSearchParams(range);
  const report=await request(base+"/finance-report?"+params,"GET",undefined,"owner");
  assert.equal(report.status,200);
  assert.ok(report.data.currencies.some((entry:{currency:string})=>entry.currency==="INR"));
  assert.equal(report.data.currencies.find((entry:{currency:string})=>entry.currency==="USD").booked_minor,"3127");
  for(const item of report.data.currencies){
    assert.deepEqual(Object.keys(item).sort(),["allocated_minor","booked_minor","currency","orders","refunded_allocations_minor"]);
  }
  assert.equal((await request(base+"/finance-report?"+params,"GET",undefined,"buyer")).status,403);
  const ops=await request(base+"/project-report","GET",undefined,"owner");
  assert.equal(ops.status,200);
  for(const row of ops.data.stages)assert.deepEqual(Object.keys(row).sort(),["projects","status"]);
  assert.equal((await request(base+"/finance-report?from=2020-01-01&until=2026-01-01","GET",undefined,"owner")).status,422);
  const key=randomUUID(),input={...range,reason:"Verify synthetic finance export"};
  const exportPath=base+"/finance-report-exports";
  const first=await request(exportPath,"POST",input,"owner",key);
  assert.equal(first.status,200);
  assert.equal((await request(exportPath,"POST",input,"owner",key)).data.id,first.data.id);
  const path="/staff/finance-report-exports/"+first.data.id;
  assert.deepEqual((await request(path,"GET",undefined,"owner")).data.report,report.data);
  assert.equal((await request(path,"GET",undefined,"buyer")).status,403);
  const secondExportPath = `/staff/organizations/${otherClient}/finance-report-exports`;
  const second = await request(secondExportPath, "POST", input, "owner", key);
  assert.equal(second.status, 200);
  assert.notEqual(second.data.id, first.data.id);
  const secondPath = `/staff/finance-report-exports/${second.data.id}`;
  const secondReport = await request(secondPath, "GET", undefined, "owner");
  assert.equal(secondReport.status, 200);
  assert.deepEqual(secondReport.data.report.currencies.map((entry: {booked_minor: string}) => entry.booked_minor), ["8645"]);
  await admin.query("UPDATE studio.staff_client_members SET revoked_at=now() WHERE client_id=$1 AND user_id=$2",[clientId,ownerId]);
  try {
    assert.equal((await request(path,"GET",undefined,"owner")).status,404);
    assert.equal((await request(exportPath,"POST",input,"owner",key)).status,404);
    assert.equal((await request(exportPath,"POST",input,"owner",randomUUID())).status,404);
    assert.equal((await request(secondPath,"GET",undefined,"owner")).status,200);
  }
  finally {await admin.query("UPDATE studio.staff_client_members SET revoked_at=NULL WHERE client_id=$1 AND user_id=$2",[clientId,ownerId]);}
  await admin.query("UPDATE studio.finance_report_exports SET expires_at=now()-interval '1 minute' WHERE id=$1",[first.data.id]);
  assert.equal((await request(path,"GET",undefined,"owner")).status,404);
});

test("F14 settlement records keep foreign capture, FX, fees and net INR separate", async () => {
  const { rows: [order] } = await admin.query(
    "SELECT o.id, p.id AS obligation FROM studio.orders o JOIN studio.payment_obligations p ON p.order_id=o.id WHERE o.client_id=$1 AND o.currency='USD' AND o.total_minor=3127",
    [clientId],
  );
  assert.ok(order);
  const { rows: [attempt] } = await admin.query(
    "INSERT INTO studio.payment_attempts(obligation_id,provider,provider_order_id,status) VALUES($1,'razorpay',$2,'captured') RETURNING id",
    [order.obligation, randomUUID()],
  );
  const { rows: [capture] } = await admin.query(
    "INSERT INTO studio.payment_captures(attempt_id,provider,provider_payment_id,amount_minor,currency) VALUES($1,'razorpay',$2,3127,'USD') RETURNING id",
    [attempt.id, randomUUID()],
  );
  const path = "/staff/payments/" + capture.id + "/settlement";
  const input = {
    reference: "synthetic-settlement-01",
    settledOn: "2026-01-01",
    fxNumerator: "831234", fxDenominator: "10000",
    grossInrMinor: "259927", feeInrMinor: "100", feeTaxInrMinor: "18", netInrMinor: "259809",
  };
  assert.equal((await request(path, "POST", input, "buyer")).status, 403);
  assert.equal((await request(path, "POST", { ...input, netInrMinor: "259808" }, "owner")).status, 422);
  assert.equal((await request(path, "POST", { ...input, grossInrMinor: "259928", netInrMinor: "259810" }, "owner")).status, 422);
  const [saved, retry] = await Promise.all([
    request(path, "POST", input, "owner"),
    request(path, "POST", input, "owner"),
  ]);
  assert.equal(saved.status, 200);
  assert.deepEqual(retry, saved);
  assert.equal(saved.data.captureCurrency, "USD");
  assert.equal(saved.data.captureAmountMinor, "3127");
  assert.equal(saved.data.netInrMinor, "259809");
  assert.deepEqual((await request(path, "POST", input, "owner")).data, saved.data);
  assert.equal((await request(path, "POST", { ...input, reference: "different-reference" }, "owner")).status, 409);
  assert.deepEqual((await request(path, "GET", undefined, "owner")).data, saved.data);
  const { rows: [original] } = await admin.query("SELECT amount_minor,currency,allocated_minor FROM studio.payment_captures WHERE id=$1", [capture.id]);
  assert.deepEqual(original, { amount_minor: "3127", currency: "USD", allocated_minor: "0" });
  await admin.query("UPDATE studio.staff_client_members SET revoked_at=now() WHERE client_id=$1 AND user_id=$2", [clientId, ownerId]);
  try {
    assert.equal((await request(path, "GET", undefined, "owner")).status, 404);
    assert.equal((await request(path, "POST", input, "owner")).status, 404);
  } finally {
    await admin.query("UPDATE studio.staff_client_members SET revoked_at=NULL WHERE client_id=$1 AND user_id=$2", [clientId, ownerId]);
  }
});

test("F26 concurrent privacy requests stay account-scoped and do not erase records",async()=>{
  const route="/account/privacy-requests";
  const requests=await Promise.all([request(route,"POST",{kind:"erasure"}),request(route,"POST",{kind:"erasure"})]);
  assert.deepEqual(requests.map(item=>item.status),[200,200]);
  assert.equal(requests[0].data.id,requests[1].data.id);
  assert.equal((await request(route)).data.length,1);
  assert.equal((await request(route,"GET",undefined,"other")).data.length,0);
  assert.equal((await request(route,"GET",undefined,"owner")).status,403);
  assert.equal((await request(route,"POST",{kind:"erasure",userId:otherId})).status,400);
  assert.equal((await request("/orders/"+orderId)).status,200);
});

test("F25 private API responses are neither shared cache entries nor indexable",async()=>{
  for(const path of ["/orders/"+orderId,"/notifications","/downloads/"+randomUUID()]){
    const response=await fetch(origin+"/api/v1"+path,{headers:headers("buyer")});
    assert.match(response.headers.get("cache-control")??"",/private.*no-store/);
    assert.match(response.headers.get("x-robots-tag")??"",/noindex/);
    assert.equal(response.headers.get("referrer-policy"),"no-referrer");
  }
});

test("F27 operations health is owner-only and exposes queue aggregates without payloads",async()=>{
  const workerDb=new Database(`postgresql://studio_worker:${credentials.worker}@127.0.0.1:${port}/studio_test`);
  try{
    await workerDb.pool.query("INSERT INTO studio.worker_heartbeats(lane,status) VALUES('billing','recovery_hold') ON CONFLICT(lane) DO UPDATE SET status=EXCLUDED.status");
    const result=await request("/staff/operations/health","GET",undefined,"owner");
    assert.equal(result.status,200);
    assert.equal(result.data.workers.find((worker:{lane:string})=>worker.lane==="billing").status,"recovery_hold");
    for(const row of result.data.queue)
      assert.deepEqual(Object.keys(row).sort(),["failed","lane","oldest_due_seconds","pending","processing"]);
    assert.equal((await request("/staff/operations/health")).status,403);
  }finally{await workerDb.close();}
});

test('mail worker consumes encrypted envelopes using its restricted role and retries without a duplicate local message',async(t)=>{
  const modulePath='../apps/worker/src/handler.js',worker=await import(modulePath).catch(()=>null);
  assert.ok(worker?.createJobHandler,'Worker job dispatcher must exist');
  const {mkdtemp,readdir,rm}=await import('node:fs/promises');const os=await import('node:os');const path=await import('node:path');
  const root=await mkdtemp(path.join(os.tmpdir(),'studio-mail-test-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const workerDb=new Database(`postgresql://studio_worker:${credentials.worker}@127.0.0.1:${port}/studio_test`);t.after(()=>workerDb.close());
  const email=randomUUID()+'@example.test';assert.equal((await request('/auth/challenges','POST',{email})).status,200);
  const job=(await admin.query("SELECT id,type,payload FROM studio.outbox WHERE type='mail' ORDER BY created_at DESC LIMIT 1")).rows[0];
  const envelopeId = job.payload.envelopeId;
  const { rows: [original] } = await admin.query('SELECT ciphertext FROM studio.secure_envelopes WHERE id=$1', [envelopeId]);
  const handler=worker.createJobHandler(workerDb,{...runtime.registry.config,mailRoot:root});
  await handler(job);
  const messagePath = path.join(root, job.id + '.json');
  const written = await readFile(messagePath, 'utf8');
  // Recreate the state left behind when the worker writes the file but its transaction rolls back.
  await admin.query('UPDATE studio.secure_envelopes SET consumed_at=NULL,ciphertext=$2 WHERE id=$1', [envelopeId, original.ciphertext]);
  await Promise.all([handler(job), handler(job)]);
  const files=await readdir(root);assert.equal(files.length,1);
  assert.equal(await readFile(messagePath, 'utf8'), written);
  const message=JSON.parse(written);
  assert.equal(message.to,email);assert.match(message.text,/\d{6}/);
  const { rows: [consumed] } = await admin.query('SELECT consumed_at,ciphertext FROM studio.secure_envelopes WHERE id=$1',[envelopeId]);
  assert.ok(consumed.consumed_at);
  assert.equal(consumed.ciphertext, '');
});

test('F19-03/F08-01 live project events: tenant-scoped rooms, revocation and bounded reconnects',async t=>{
  const {eventStreamLimits}=await import('../apps/api/src/modules/project-workspace.js');
  const streamToken=randomUUID();
  await admin.query(`INSERT INTO studio.sessions(token_digest,user_id,csrf_digest,mfa,expires_at) VALUES($1,$2,$3,false,now()+interval '1 hour')`,[digest(credentials.secret,streamToken),buyerId,digest(credentials.secret,csrf)]);
  const streamHeaders={Cookie:'studio='+streamToken,'X-CSRF-Token':csrf};
  const url=origin+'/api/v1/projects/'+projectId+'/events';
  const controllers:AbortController[]=[];t.after(()=>controllers.forEach(c=>c.abort()));
  const open=async(h:Record<string,string>)=>{const c=new AbortController();controllers.push(c);return fetch(url,{headers:h,signal:c.signal});};
  // Another tenant cannot join this project's room.
  const foreign=await open(headers('other'));
  assert.equal(foreign.status,404);
  // The member receives a minimal versioned event for new activity.
  const live=await open(streamHeaders);
  assert.equal(live.status,200);
  assert.match(live.headers.get('content-type')??'',/text\/event-stream/);
  const reader=live.body!.pipeThrough(new TextDecoderStream()).getReader();
  let text='';
  const until=async(pattern:RegExp,ms:number)=>{const end=Date.now()+ms;while(!pattern.test(text)){assert.ok(Date.now()<end,'timed out waiting for '+pattern+' in '+text);const part=await Promise.race([reader.read(),new Promise<{done:true,value:undefined}>(r=>setTimeout(()=>r({done:true,value:undefined}),end-Date.now()))]);if(part.done)break;text+=part.value;}};
  await until(/retry: 5000/,3000);
  await admin.query("INSERT INTO studio.project_activity(project_id,kind,value) VALUES($1,'stage_changed','in_review')",[projectId]);
  await until(/"v":1,"id":"[0-9a-f-]+","kind":"stage_changed"/,4000);
  assert.doesNotMatch(text,/in_review/,'event payload stays minimal; details come from the REST activity endpoint');
  // Revoking the session ends the stream promptly and sends no further events.
  const revokedAt=Date.now();
  await admin.query("UPDATE studio.sessions SET revoked_at=now() WHERE token_digest=$1",[digest(credentials.secret,streamToken)]);
  await until(/event: revoked/,3000);
  assert.ok(Date.now()-revokedAt<=2500,'revocation closed the stream within 2.5 s');
  await admin.query("INSERT INTO studio.project_activity(project_id,kind,value) VALUES($1,'stage_changed','after_revoke')",[projectId]);
  await new Promise(r=>setTimeout(r,1500));
  assert.equal((text.match(/"kind":"stage_changed"/g)??[]).length,1);
  assert.equal((await open(streamHeaders)).status,401);
  // Reconnect storms are bounded: concurrent streams per user, then connects per minute.
  const streams=[];for(let i=0;i<eventStreamLimits.perUser;i++)streams.push(await open(headers('buyer')));
  assert.deepEqual(streams.map(s=>s.status),Array(eventStreamLimits.perUser).fill(200));
  const extra=await open(headers('buyer'));assert.equal(extra.status,429);
  assert.equal((await extra.json()).error.code,'STREAM_LIMIT');
  controllers.forEach(c=>c.abort());await new Promise(r=>setTimeout(r,300));
  let limited=0;
  for(let i=0;i<eventStreamLimits.connectsPerMinute+2;i++){const c=new AbortController();const res=await fetch(url,{headers:headers('buyer'),signal:c.signal});if(res.status===429)limited++;c.abort();await new Promise(r=>setTimeout(r,20));}
  assert.ok(limited>=1,'reconnect rate limit engaged');
});

test('F19-02 a lost queue is rebuilt from durable records without changing payment or approval state',async t=>{
  const {rebuildQueue}=await import('../apps/worker/src/rebuild.js');
  const {seal}=await import('../apps/api/src/platform/crypto.js');
  const workerDb=new Database(`postgresql://studio_worker:${credentials.worker}@127.0.0.1:${port}/studio_test`);t.after(()=>workerDb.close());
  const order=await makeCashfreeTestOrder();
  const {rows:[obligation]}=await admin.query("SELECT id,status FROM studio.payment_obligations WHERE order_id=$1",[order.data.id]);
  const {rows:[attempt]}=await admin.query("INSERT INTO studio.payment_attempts(obligation_id,provider,provider_order_id,status) VALUES($1,'razorpay',$2,'active') RETURNING id",[obligation.id,'order_'+randomUUID()]);
  const {rows:[envelope]}=await admin.query("INSERT INTO studio.secure_envelopes(ciphertext,expires_at) VALUES($1,now()+interval '10 minutes') RETURNING id",[seal(credentials.envelope,{to:randomUUID()+'@example.test',subject:'Fixture',text:'Fixture'})]);
  const snapshot=async()=>(await admin.query(`SELECT (SELECT status FROM studio.payment_attempts WHERE id=$1) AS attempt,
    (SELECT status FROM studio.payment_obligations WHERE id=$2) AS obligation,
    (SELECT count(*)::int FROM studio.payment_captures c WHERE c.attempt_id=$1) AS captures,
    (SELECT count(*)::int FROM studio.approvals) AS approvals`,[attempt.id,obligation.id])).rows[0];
  const before=await snapshot();
  // Simulate queue loss: every job for this work is gone.
  await admin.query("DELETE FROM studio.outbox WHERE payload->>'attemptId'=$1 OR payload->>'envelopeId'=$2",[attempt.id,envelope.id]);
  const jobs=async()=>(await admin.query("SELECT type,status FROM studio.outbox WHERE payload->>'attemptId'=$1 OR payload->>'envelopeId'=$2 ORDER BY type",[attempt.id,envelope.id])).rows;
  assert.deepEqual(await jobs(),[]);
  const rebuilt=await rebuildQueue(workerDb);
  assert.ok(rebuilt.payments>=1&&rebuilt.mail>=1);
  assert.deepEqual(await jobs(),[{type:'mail',status:'pending'},{type:'payment.reconcile',status:'pending'}]);
  await rebuildQueue(workerDb);
  assert.equal((await jobs()).length,2,'a second rebuild adds no duplicates');
  assert.deepEqual(await snapshot(),before,'the queue holds no payment or approval authority');
  assert.equal(before.attempt,'active');
});

test('F18-01 mail keys deduplicate; retries respect bounce/complaint suppression and per-recipient rate limits',async t=>{
  const worker=await import('../apps/worker/src/handler.js');
  const {seal}=await import('../apps/api/src/platform/crypto.js');
  const {mkdtemp,readdir,rm}=await import('node:fs/promises');const os=await import('node:os');const path=await import('node:path');
  const root=await mkdtemp(path.join(os.tmpdir(),'studio-mail-f18-'));t.after(()=>rm(root,{recursive:true,force:true}));
  const workerDb=new Database(`postgresql://studio_worker:${credentials.worker}@127.0.0.1:${port}/studio_test`);t.after(()=>workerDb.close());
  const config={...runtime.registry.config,mailRoot:root};
  const handler=worker.createJobHandler(workerDb,config);
  const queue=async(to:string,key:string)=>{
    const {rows:[envelope]}=await admin.query("INSERT INTO studio.secure_envelopes(ciphertext,expires_at) VALUES($1,now()+interval '10 minutes') RETURNING id",[seal(credentials.envelope,{to,subject:'Fixture',text:'Fixture notice'})]);
    const {rows:[job]}=await admin.query("INSERT INTO studio.outbox(type,dedupe_key,payload) VALUES('mail',$1,$2) ON CONFLICT(dedupe_key) DO NOTHING RETURNING id,type,payload",[key,JSON.stringify({envelopeId:envelope.id})]);
    return job;
  };
  // Recipient + event + channel key: a second enqueue of the same notice creates no second job.
  const person=randomUUID()+'@example.test',eventKey='mail:'+person+':review.ready:v1';
  const first=await queue(person,eventKey);assert.ok(first);
  assert.equal(await queue(person,eventKey),undefined);
  await handler(first);
  assert.equal((await readdir(root)).length,1);
  // A bounced address is skipped on every later notice and retry, and nothing is sent.
  const bounced=randomUUID()+'@example.test';
  await worker.suppressRecipient(workerDb,config,bounced,'bounce');
  const toBounced=await queue(bounced,'mail:'+bounced+':payment.due:v1');
  await handler(toBounced);await handler(toBounced);
  assert.equal((await readdir(root)).length,1);
  assert.ok((await admin.query("SELECT consumed_at FROM studio.secure_envelopes WHERE id=$1",[toBounced.payload.envelopeId])).rows[0].consumed_at);
  assert.equal((await admin.query("SELECT count(*)::int n FROM studio.audit_events WHERE action='mail.suppressed' AND target_id=$1",[toBounced.payload.envelopeId])).rows[0].n,1);
  const complained=randomUUID()+'@example.test';
  await worker.suppressRecipient(workerDb,config,complained,'complaint');
  await handler(await queue(complained,'mail:'+complained+':update:v1'));
  assert.equal((await readdir(root)).length,1);
  // Per-recipient cap: the 11th mail in an hour is deferred (retryable error) and stays unsent.
  const busy=randomUUID()+'@example.test';
  for(let i=0;i<worker.mailPerRecipientHour;i++)await handler(await queue(busy,'mail:'+busy+':notice-'+i));
  assert.equal((await readdir(root)).length,1+worker.mailPerRecipientHour);
  const over=await queue(busy,'mail:'+busy+':notice-over');
  await assert.rejects(handler(over),{code:'MAIL_RATE_LIMITED'});
  assert.equal((await readdir(root)).length,1+worker.mailPerRecipientHour);
  assert.equal((await admin.query("SELECT consumed_at FROM studio.secure_envelopes WHERE id=$1",[over.payload.envelopeId])).rows[0].consumed_at,null);
  // The suppression list is invisible to the API role and stores no plain address.
  await assert.rejects(runtime.db.tx(undefined,tx=>tx.query('SELECT 1 FROM studio.mail_suppressions')),{code:'42501'});
  assert.equal((await admin.query("SELECT count(*)::int n FROM studio.mail_suppressions WHERE recipient_hash LIKE '%@%'")).rows[0].n,0);
});

test('final delivery requires current approval and payment and withdrawal invalidates issued downloads',async t=>{
  assert.equal((await request('/projects/'+projectId+'/deliveries')).status,200);
  const quote=await request('/staff/quotes','POST',{clientId},'owner');assert.equal(quote.status,200);
  const scope={deliverables:[{title:'Final artwork',kind:'image'}],includedRevisions:1,turnaroundDays:3};
  const revision=await request('/staff/quotes/'+quote.data.id+'/revisions','POST',{scope,currency:'INR',amountMinor:'1900',taxMinor:'0',expiresAt:new Date(Date.now()+3600000).toISOString()},'owner');
  assert.equal((await request('/staff/quote-revisions/'+revision.data.id+'/send','POST',{},'owner')).status,200);
  const purchase=await request('/quotes/'+quote.data.id+'/accept','POST',{revisionId:revision.data.id},'buyer',randomUUID());assert.equal(purchase.status,200);
  const pid=purchase.data.projectIds[0];
  assert.equal((await request('/projects/'+pid+'/brief/submit','POST',{expectedRevision:1})).status,200);
  const { rows: [obligation] } = await admin.query("SELECT id FROM studio.payment_obligations WHERE order_id=$1", [purchase.data.id]);
  const providerOrder = randomUUID();
  await admin.query(
    "INSERT INTO studio.payment_attempts(obligation_id,provider,provider_order_id,status) VALUES($1,'razorpay',$2,'active')",
    [obligation.id, providerOrder],
  );
  const providerPayment = 'pay_'+randomUUID();
  const earlyDispute = 'disp_'+randomUUID();
  assert.equal((await sendRazorpayDispute(providerPayment,earlyDispute,'created',2000,1900)).status,200);
  const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: {
    id: providerPayment, order_id: providerOrder, amount: 1900, currency: "INR", status: "captured",
  } } } });
  const captured = await fetch(origin+"/api/v1/webhooks/payments/razorpay", { method:"POST", headers:{
    "Content-Type":"application/json", "X-Razorpay-Event-Id":randomUUID(),
    "X-Razorpay-Signature":createHmac("sha256",credentials.secret).update(raw).digest("hex"),
  }, body:raw });
  assert.equal((await captured.json()).data.captured, true);
  const captureState = async () => (await admin.query(
    'SELECT dispute_hold,allocated_minor,refunded_minor FROM studio.payment_captures WHERE provider_payment_id=$1',[providerPayment],
  )).rows[0];
  assert.deepEqual(await captureState(),{dispute_hold:true,allocated_minor:'1900',refunded_minor:'0'});
  assert.equal((await sendRazorpayDispute(providerPayment,earlyDispute,'won',2001,1900)).status,200);
  assert.equal((await captureState()).dispute_hold,false);
  for(const status of ['queued','in_progress','in_review']){
    const current=(await request('/projects/'+pid)).data;
    assert.equal((await request('/staff/projects/'+pid+'/transitions','POST',{status,expectedRevision:current.revision,reason:'Synthetic delivery flow'},'owner')).status,200);
  }
  const deliv=(await request('/projects/'+pid+'/deliverables')).data[0];
  const assetId=randomUUID(),{Storage}=await import('../packages/integrations/storage.js'),storage=new Storage(runtime.registry.config);
  const bytes=Buffer.from('approved synthetic final bytes'),key='clean/'+pid+'/'+assetId;
  const head=await storage.put(key,bytes,'application/octet-stream');
  await admin.query(`INSERT INTO studio.assets(id,project_id,owner_id,kind,state,object_key,clean_key,checksum,size_bytes,mime,original_name,metadata) VALUES($1,$2,$3,'image','clean',$4,$5,$6,$7,'image/png','approved.png',$8)`,[assetId,pid,ownerId,'quarantine/'+pid+'/'+assetId,key,head.checksum,bytes.length,JSON.stringify({cleanVersion:head.version})]);
  const previewKey = 'preview/'+pid+'/'+assetId+'.jpg';
  const previewBytes = Buffer.from('synthetic preview');
  const previewObject = await storage.put(previewKey, previewBytes, 'image/jpeg');
  await admin.query(
    "INSERT INTO studio.asset_variants(project_id,asset_id,kind,key,checksum) VALUES($1,$2,'preview',$3,$4)",
    [pid, assetId, previewKey, previewObject.checksum],
  );
  const version=await request('/staff/deliverables/'+deliv.id+'/versions','POST',{expectedRevision:deliv.revision,assets:[{assetId,role:'preview'},{assetId,role:'final'}]},'owner');
  const published=await request('/staff/deliverable-versions/'+version.data.id+'/publish','POST',{expectedRevision:1},'owner');
  const plan=await request('/staff/projects/'+pid+'/scope-revisions','POST',{reason:'Final delivery plan',milestones:[{title:'Approved artwork',criteria:'Client approval',weight:10000,deliverableIds:[deliv.id]}]},'owner');
  await request('/staff/scope-revisions/'+plan.data.id+'/activate','POST',{},'owner');
  const release=async()=>request('/staff/projects/'+pid+'/deliveries','POST',{expectedRevision:(await request('/projects/'+pid)).data.revision,items:[{versionId:version.data.id,assetId,label:'Final artwork',format:'PNG'}]},'owner',randomUUID());
  assert.equal((await release()).status,409);
  assert.equal((await request('/deliverable-versions/'+version.data.id+'/approvals','POST',{decision:'approved',expectedRevision:published.data.revision,note:''},'buyer',randomUUID())).status,200);
  await request('/staff/milestones/'+plan.data.milestones[0].id+'/complete','POST',{},'owner');
  await admin.query("UPDATE studio.payment_obligations SET status='refunded' WHERE order_id=$1",[purchase.data.id]);assert.equal((await release()).status,409);
  await admin.query("UPDATE studio.payment_obligations SET status='satisfied' WHERE order_id=$1",[purchase.data.id]);
  const released=await release();assert.equal(released.status,200);
  assert.equal((await request('/projects/'+pid+'/deliveries','GET',undefined,'other')).status,404);
  const preview = await request('/assets/'+assetId+'/downloads','POST',{variant:'preview'});
  assert.equal(preview.status, 200);
  const deniedPreview = await fetch(origin+preview.data.path,{headers:headers('other')});
  assert.equal(deniedPreview.status,401);
  assert.doesNotMatch(await deniedPreview.text(), /synthetic preview/);
  const allowedPreview = await fetch(origin+preview.data.path,{headers:headers('buyer')});
  assert.equal(allowedPreview.status,200);
  assert.deepEqual(Buffer.from(await allowedPreview.arrayBuffer()),previewBytes);
  const download=await request('/assets/'+assetId+'/downloads','POST',{variant:'original',releaseId:released.data.id});assert.equal(download.status,200);
  assert.equal((await fetch(origin+download.data.path)).status,401);
  assert.equal((await fetch(origin+download.data.path,{headers:headers('other')})).status,401);
  assert.equal((await fetch(origin+download.data.path,{headers:{...headers('buyer'),Range:'bytes=2-6'}})).status,409);
  const whole=await fetch(origin+download.data.path,{headers:headers('buyer')});assert.equal(whole.status,200);
  assert.deepEqual(Buffer.from(await whole.arrayBuffer()),bytes);
  assert.equal((await fetch(origin+download.data.path,{headers:headers('buyer')})).status,409);
  const part=await fetch(origin+download.data.path,{headers:{...headers('buyer'),Range:'bytes=2-6'}});
  assert.equal(part.status,206);
  assert.deepEqual(Buffer.from(await part.arrayBuffer()),bytes.subarray(2,7));
  const { rows: [refund] } = await admin.query(
    "INSERT INTO studio.refunds(capture_id,amount_minor) SELECT id, 100 FROM studio.payment_captures WHERE provider_payment_id=$1 RETURNING id",
    [providerPayment],
  );
  try {
    assert.equal((await request('/assets/'+assetId+'/downloads','POST',{variant:'original',releaseId:released.data.id})).status,409);
    assert.equal((await fetch(origin+download.data.path,{headers:{...headers('buyer'),Range:'bytes=2-6'}})).status,409);
  } finally {
    await admin.query("UPDATE studio.refunds SET status='failed' WHERE id=$1",[refund.id]);
  }
  await admin.query("UPDATE studio.projects SET status='on_hold' WHERE id=$1",[pid]);
  assert.equal((await fetch(origin+download.data.path,{headers:{...headers('buyer'),Range:'bytes=2-6'}})).status,404);
  await admin.query("UPDATE studio.projects SET status='delivered' WHERE id=$1",[pid]);
  await admin.query("UPDATE studio.payment_obligations SET status='refunded' WHERE order_id=$1",[purchase.data.id]);
  assert.equal((await fetch(origin+download.data.path,{headers:{...headers('buyer'),Range:'bytes=2-6'}})).status,409);
  await admin.query("UPDATE studio.payment_obligations SET status='satisfied' WHERE order_id=$1",[purchase.data.id]);
  const rangeOptions={headers:{...headers('buyer'),Range:'bytes=2-6'}};
  const deliveryDispute = 'disp_'+randomUUID();
  assert.equal((await sendRazorpayDispute(providerPayment,deliveryDispute,'created',2010,1900)).status,200);
  assert.equal((await fetch(origin+download.data.path,rangeOptions)).status,409);
  assert.equal((await sendRazorpayDispute(providerPayment,deliveryDispute,'won',2011,1900)).status,200);
  const resumed = await fetch(origin+download.data.path,rangeOptions);
  assert.equal(resumed.status,206);
  assert.deepEqual(Buffer.from(await resumed.arrayBuffer()),bytes.subarray(2,7));
  const filePath=(await import("node:path")).resolve(runtime.registry.config.storageRoot??".local/storage",key);
  const { rename }=await import("node:fs/promises");
  const moved=filePath+".test-unavailable";
  await rename(filePath,moved);
  try {
    assert.equal((await fetch(origin+download.data.path,rangeOptions)).status,409);
  } finally {
    await rename(moved,filePath);
  }
  await admin.query("UPDATE studio.assets SET state='rejected' WHERE id=$1",[assetId]);
  assert.equal((await fetch(origin+download.data.path,rangeOptions)).status,409);
  await admin.query("UPDATE studio.assets SET state='clean' WHERE id=$1",[assetId]);
  const versionRoute='/deliverable-versions/'+version.data.id+'/approvals';
  const review=(await request('/deliverables/'+deliv.id+'/versions')).data[0];
  const revoked=await request(versionRoute,'POST',{decision:'revoked',expectedRevision:review.revision},'buyer',randomUUID());
  assert.equal(revoked.status,200);
  assert.equal((await fetch(origin+download.data.path,rangeOptions)).status,404);
  assert.equal((await request(versionRoute,'POST',{decision:'approved',expectedRevision:revoked.data.revision},'buyer',randomUUID())).status,200);
  await t.test("original delivery rechecks authorization after opening storage", async t => {
    const ticket = await request('/assets/'+assetId+'/downloads','POST',{variant:'original',releaseId:released.data.id});
    assert.equal(ticket.status, 200);
    const { Readable } = await import('node:stream');
    const stream = Readable.from([bytes]);
    t.mock.method(Storage.prototype, 'download', async () => {
      await admin.query("UPDATE studio.projects SET status='on_hold' WHERE id=$1",[pid]);
      return { stream, disposition:'attachment', mime:'application/octet-stream' };
    });
    try {
      const response = await fetch(origin+ticket.data.path,{headers:headers('buyer')});
      assert.equal(response.status, 404);
      assert.doesNotMatch(await response.text(), /approved synthetic final bytes/);
      assert.ok(stream.destroyed);
    } finally {
      await admin.query("UPDATE studio.projects SET status='delivered' WHERE id=$1",[pid]);
    }
  });
  await t.test("an open final download closes when its authorization check stalls", async t => {
    const ticket = await request('/assets/'+assetId+'/downloads','POST',{variant:'original',releaseId:released.data.id});
    assert.equal(ticket.status, 200);
    const { Readable } = await import('node:stream');
    const { setTimeout: delay } = await import('node:timers/promises');
    const stream = Readable.from((async function* () {
      while (true) {
        yield bytes;
        await delay(50);
      }
    })());
    t.mock.method(Storage.prototype, 'download', async () => ({
      stream, disposition: 'attachment', mime: 'application/octet-stream',
    }));
    const controller = new AbortController();
    let releaseCheck!: () => void;
    const stalled = new Promise<void>(resolve => { releaseCheck = resolve; });
    let safetyTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      const response = await fetch(origin+ticket.data.path,{headers:headers('buyer'),signal:controller.signal});
      assert.equal(response.status, 200);
      const reader = response.body!.getReader();
      assert.equal((await reader.read()).done, false);
      const blockedCheck = t.mock.method(runtime.db, 'tx', () => stalled);
      const consume = async () => {
        while (!(await reader.read()).done) { /* drain the stream */ }
      };
      await assert.rejects(Promise.race([
        consume(),
        new Promise((resolve) => { safetyTimer = setTimeout(resolve, 8500); }),
      ]));
      assert.equal(blockedCheck.mock.callCount(), 1);
    } finally {
      if (safetyTimer) clearTimeout(safetyTimer);
      releaseCheck();
      controller.abort();
      stream.destroy();
    }
  });
  await t.test("placing a project on hold terminates an active final download", async t => {
    const ticket = await request('/assets/'+assetId+'/downloads','POST',{variant:'original',releaseId:released.data.id});
    assert.equal(ticket.status, 200);
    const { Readable } = await import('node:stream');
    const { setTimeout: delay } = await import('node:timers/promises');
    const stream = Readable.from((async function* () {
      while (true) {
        yield bytes;
        await delay(50);
      }
    })());
    const storage = t.mock.method(Storage.prototype, 'download', async () => ({
      stream, disposition: 'attachment', mime: 'application/octet-stream',
    }));
    const controller = new AbortController();
    try {
      const response = await fetch(origin+ticket.data.path,{headers:headers('buyer'),signal:controller.signal});
      assert.equal(response.status, 200);
      const reader = response.body!.getReader();
      assert.equal((await reader.read()).done, false);
      await admin.query("UPDATE studio.projects SET status='on_hold' WHERE id=$1",[pid]);
      const heldAt = performance.now();
      const consume = async () => {
        while (!(await reader.read()).done) { /* drain the stream */ }
      };
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        await assert.rejects(Promise.race([
          consume(),
          new Promise<void>(resolve => { timeout = setTimeout(resolve, 7500); }),
        ]));
      } finally {
        if (timeout) clearTimeout(timeout);
      }
      // F16-03: measured bound = recheck interval (5 s) + recheck timeout (2 s).
      const terminatedAfterMs = Math.round(performance.now() - heldAt);
      assert.ok(terminatedAfterMs <= 7000, "in-flight download ended " + terminatedAfterMs + " ms after the hold");
      console.log("F16-03 in-flight termination after hold: " + terminatedAfterMs + " ms");
      const retry = await fetch(origin+ticket.data.path,{...rangeOptions,signal:controller.signal});
      assert.equal(retry.status, 404);
      assert.equal(storage.mock.callCount(), 1);
    } finally {
      controller.abort();
      stream.destroy();
      await admin.query("UPDATE studio.projects SET status='delivered' WHERE id=$1",[pid]);
    }
  });
  const notices=await request('/notifications');
  assert.ok(notices.data.some((notice: { release_id: string; href: string })=>notice.release_id===released.data.id && notice.href==='/live'));
  assert.equal((await request('/notifications','GET',undefined,'other')).data.length,0);
  assert.equal((await request('/notifications/'+released.data.id+'/read','POST',{},'other')).status,404);
  assert.equal((await request('/notifications/'+released.data.id+'/read','POST',{})).status,200);
  assert.equal((await request('/notification-preferences')).data.marketing_email,false);
  assert.deepEqual((await request('/notification-preferences','PUT',{marketing_email:true,marketing_whatsapp:false})).data,
    {marketing_email:true,marketing_whatsapp:false});
  assert.equal((await request('/notification-preferences','GET',undefined,'other')).data.marketing_email,false);
  const mail=(await admin.query(`SELECT e.ciphertext FROM studio.outbox j JOIN studio.secure_envelopes e
    ON e.id=(j.payload->>'envelopeId')::uuid WHERE j.dedupe_key=$1`,['delivery:'+released.data.id])).rows;
  assert.equal(mail.length,1);
  const notice=unseal<{ text:string }>(credentials.envelope,mail[0].ciphertext);
  const portal = new URL(notice.text.slice(notice.text.lastIndexOf(" ") + 1));
  assert.equal(portal.origin, runtime.registry.config.origin);
  assert.equal(portal.pathname, "/live");
  assert.deepEqual([...portal.searchParams], [["project", pid], ["view", "payment"]]);
  assert.doesNotMatch(notice.text,/approved\.png|\/downloads\/|X-Amz-/);
  assert.equal((await request('/delivery-releases/'+released.data.id+'/acknowledge','POST',{})).status,200);
  assert.equal((await request('/projects/'+pid)).data.status,'completed');
  assert.equal((await request('/staff/delivery-releases/'+released.data.id+'/withdraw','POST',{reason:'Synthetic withdrawal'},'owner')).status,200);
  assert.equal((await fetch(origin+download.data.path,{headers:headers('buyer')})).status,404);
});

test("F17 durable messaging preserves edit history and isolates internal events", async () => {
  const path="/projects/"+projectId+"/messages";
  const key=randomUUID();
  const body={body:"<script>synthetic plain-text fixture</script>"};
  const replay=await Promise.all([request(path,"POST",body,"buyer",key),request(path,"POST",body,"buyer",key)]);
  assert.deepEqual(replay.map(item=>item.status),[200,200]);
  assert.deepEqual(replay[0].data,replay[1].data);
  const initial=replay[0].data;
  const edited=await request(path,"POST",{body:"Updated draft note",replaces:initial.sequence},"buyer",randomUUID());
  assert.equal(edited.status,200);
  assert.equal((await request(path,"POST",{body:"Stale edit",replaces:initial.sequence},"buyer",randomUUID())).status,409);
  const privateAsset=randomUUID(), sharedAsset=randomUUID(), dirtyAsset=randomUUID();
  const { Storage } = await import('../packages/integrations/storage.js');
  const { default: sharp } = await import('sharp');
  const previewBytes = await sharp({create:{width:8,height:8,channels:3,background:'#7040cc'}}).jpeg().toBuffer();
  const storage = new Storage(runtime.registry.config);
  for(const [asset,state] of [[privateAsset,"clean"],[sharedAsset,"clean"],[dirtyAsset,"pending"]]){
    await admin.query(`INSERT INTO studio.assets(id,project_id,owner_id,kind,state,object_key,size_bytes,mime,original_name)
      VALUES($1,$2,$3,'image',$4,$5,1,'image/png','attachment.png')`,[asset,projectId,ownerId,state,'quarantine/'+projectId+'/'+asset]);
    if (state === "clean") {
      const previewKey = `preview/${projectId}/${asset}.jpg`;
      const stored = await storage.put(previewKey, previewBytes, 'image/jpeg');
      await admin.query(
        "INSERT INTO studio.asset_variants(project_id,asset_id,kind,key,checksum,metadata) VALUES($1,$2,'preview',$3,$4,$5)",
        [projectId, asset, previewKey, stored.checksum, JSON.stringify({storageVersion: stored.version})],
      );
    }
  }
  const note=await request(path,"POST",{body:"Internal note sentinel",visibility:"internal",attachments:[privateAsset]},"owner",randomUUID());
  assert.equal(note.status,200);
  assert.equal((await request(path,"POST",{body:"Not permitted",visibility:"internal"},"buyer",randomUUID())).status,403);
  assert.equal((await request(path,"POST",{...body,attachmentIds:[randomUUID()]},"buyer",randomUUID())).status,400);
  assert.equal((await request(path,"GET",undefined,"other")).status,404);
  const recovered=await request(path+"?after="+initial.sequence);
  assert.deepEqual(recovered.data.events.map((event:{body:string})=>event.body),["Updated draft note"]);
  assert.equal((await request(path)).data.events[0].body,body.body);
  assert.equal((await request(path,"GET",undefined,"owner")).data.events.at(-1).body,"Internal note sentinel");
  assert.equal((await request(path+"/read","PUT",{sequence:note.data.sequence})).status,404);
  assert.equal((await request(path+"/read","PUT",{sequence:edited.data.sequence})).data.readThrough,edited.data.sequence);
  assert.equal((await request(path+"/read","PUT",{sequence:initial.sequence})).data.readThrough,edited.data.sequence);
  assert.equal((await request(path,"POST",{body:"Unsafe",attachments:[dirtyAsset]},"owner",randomUUID())).status,422);
  assert.equal((await request(path,"POST",{body:"Not the owner",attachments:[sharedAsset]},"buyer",randomUUID())).status,422);
  const shared=await request(path,"POST",{body:"Shared preview",attachments:[sharedAsset]},"owner",randomUUID());
  assert.equal(shared.status,200);
  const afterNote=await request(path+"?after="+edited.data.sequence);
  assert.deepEqual(afterNote.data.events.map((event:{attachment_ids:string[]})=>event.attachment_ids),[[sharedAsset]]);
  assert.equal((await request('/assets/'+privateAsset+'/downloads','POST',{variant:'preview'})).status,404);
  const preview = await request('/assets/'+sharedAsset+'/downloads','POST',{variant:'preview'});
  assert.equal(preview.status, 200);
  const stranger = await fetch(origin+preview.data.path,{headers:headers('other')});
  assert.equal(stranger.status, 401);
  const downloaded = await fetch(origin+preview.data.path,{headers:headers('buyer')});
  assert.equal(downloaded.status, 200);
  assert.equal(downloaded.headers.get('content-type'), 'application/octet-stream');
  assert.equal(downloaded.headers.get('content-disposition'), 'attachment; filename="preview.jpg"');
  assert.equal(downloaded.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()), previewBytes);
  assert.equal((await request('/assets/'+sharedAsset+'/downloads','POST',{variant:'original'})).status,404);
  assert.equal((await admin.query("SELECT count(*)::int AS n FROM studio.outbox WHERE payload::text LIKE '%Internal note sentinel%'")).rows[0].n,0);
});

test("F19 committed job lanes recover expired leases without borrowing other lanes", async () => {
  const media=await runtime.db.tx(undefined,tx=>enqueue(tx,"media.process","fixture-media:"+randomUUID(),{}));
  const reporting=await runtime.db.tx(undefined,tx=>enqueue(tx,"fixture.reporting","fixture-report:"+randomUUID(),{}));
  await admin.query("UPDATE studio.outbox SET status='processing',attempts=1,next_at=now()-interval '2 days',leased_until=now()-interval '1 minute' WHERE id=$1",[media]);
  const seen:string[]=[];
  assert.equal(await runJob(runtime.db,async job=>{seen.push(job.id);},["media.process"]),true);
  assert.ok(seen.includes(media));
  const { rows }=await admin.query("SELECT id,status,attempts FROM studio.outbox WHERE id=ANY($1::uuid[])",[[media,reporting]]);
  assert.equal(rows.find(row=>row.id===media).status,"complete");
  assert.equal(rows.find(row=>row.id===media).attempts,2);
  assert.equal(rows.find(row=>row.id===reporting).status,"pending");
  await admin.query("UPDATE studio.outbox SET status='processing',attempts=5,leased_until=now()-interval '1 minute' WHERE id=$1",[reporting]);
  let exhaustedRan=false;
  assert.equal(await runJob(runtime.db,async()=>{exhaustedRan=true;},["fixture.reporting"]),true);
  assert.equal(exhaustedRan,false);
  assert.equal((await admin.query("SELECT status FROM studio.outbox WHERE id=$1",[reporting])).rows[0].status,"failed");
  const activity=await request("/projects/"+projectId+"/activity");
  assert.equal(activity.status,200);
  assert.ok(activity.data.events.every((event:{ id:string })=>typeof event.id==="string"));
  assert.equal((await request("/projects/"+projectId+"/activity","GET",undefined,"other")).status,404);
});

test("F21 manual cycles grant capacity once and only after verified payment", async () => {
  const quote=await request("/staff/quotes","POST",{clientId},"owner");
  const revised=await request("/staff/quotes/"+quote.data.id+"/revisions","POST",{
    scope:{deliverables:[{title:"Manual recurring fixture",kind:"image"}],includedRevisions:0,turnaroundDays:3},
    currency:"INR",amountMinor:"3400",taxMinor:"0",expiresAt:new Date(Date.now()+3600000).toISOString(),
  },"owner");
  assert.equal((await request("/staff/quote-revisions/"+revised.data.id+"/send","POST",{},"owner")).status,200);
  const order=await request("/quotes/"+quote.data.id+"/accept","POST",{revisionId:revised.data.id},"buyer",randomUUID());
  assert.equal(order.status,200);
  const plan=await request("/staff/organizations/"+clientId+"/recurring-plans","POST",{
    title:"Monthly synthetic scope",currency:"INR",totalMinor:"3400",units:4,maxActive:2,
    includedRevisions:1,terms:"Four units per cycle and cancellation at UTC month end.",
    cancellationPolicy:"utc_month_end",
  },"owner");
  assert.equal(plan.status,200);
  const path="/recurring-plans/"+plan.data.id;
  const cyclePath="/staff"+path+"/cycles";
  const date=new Date();
  const startsOn=date.toISOString().slice(0,7)+"-01";
  const cycle={orderId:order.data.id,startsOn};
  assert.equal((await request(cyclePath,"POST",cycle,"owner")).status,409);
  assert.equal((await request(path+"/accept","POST",{cancellationPolicy:"utc_month_end"},"other")).status,404);
  assert.equal((await request(path+"/accept","POST",{cancellationPolicy:"utc_month_end"})).status,200);
  const attached=await Promise.all([request(cyclePath,"POST",cycle,"owner"),request(cyclePath,"POST",cycle,"owner")]);
  assert.deepEqual(attached.map(x=>x.status),[200,200]);
  assert.equal(attached[0].data.id,attached[1].data.id);
  assert.equal((await request(path)).data.cycles[0].credited_units,0);
  const { rows:[obligation] }=await admin.query("SELECT id FROM studio.payment_obligations WHERE order_id=$1",[order.data.id]);
  const originalAccess=await request("/projects/"+projectId+"/deliveries");
  const originalReadiness=(await request("/projects/"+projectId)).data.readiness;
  await admin.query("INSERT INTO studio.payment_attempts(obligation_id,provider,status) VALUES($1,'razorpay','failed')",[obligation.id]);
  assert.equal((await request(path)).data.cycles[0].credited_units,0);
  assert.deepEqual(await request("/projects/"+projectId+"/deliveries"),originalAccess);
  assert.deepEqual((await request("/projects/"+projectId)).data.readiness,originalReadiness);
  const ref="order_"+randomUUID();
  await admin.query("INSERT INTO studio.payment_attempts(obligation_id,provider,provider_order_id,status) VALUES($1,'razorpay',$2,'active')",[obligation.id,ref]);
  const {applyCapture}=await import("../apps/api/src/modules/billing.js");
  const capture={id:"pay_"+randomUUID(),order_id:ref,amount:3400,currency:"INR",status:"captured"};
  for(let i=0;i<2;i++)await runtime.db.tx(undefined,tx=>applyCapture(tx,capture),"billing");
  assert.deepEqual((await request(path)).data.cycles.map((x:{credited_units:number})=>x.credited_units),[4]);
  const cancelled=await request(path+"/cancel","POST",{});
  assert.equal(cancelled.status,200);
  assert.ok(cancelled.data.cancel_at>startsOn);
  assert.equal((await request(cyclePath,"POST",{...cycle,startsOn:cancelled.data.cancel_at},"owner")).status,409);
  assert.deepEqual((await request(path)).data.cycles.map((x:{credited_units:number})=>x.credited_units),[4]);
  assert.equal((await request("/orders/"+order.data.id)).data.obligations[0].status,"satisfied");
});

test("F22 local consent and budget controls leave the authoritative brief unchanged", async () => {
  const path="/projects/"+projectId+"/brief";
  const baseline=(await request(path)).data;
  const assistance=path+"/draft-assistance";
  const before=(await admin.query("SELECT count(*) FROM studio.outbox")).rows[0].count;
  assert.equal((await request(assistance,"POST",{consent:false})).data.status,"declined");
  assert.equal((await request(assistance,"POST",{consent:true})).data.status,"unavailable");
  runtime.registry.config.localBriefDrafting=true;
  try {
    const draft=await request(assistance,"POST",{
      consent:true,goal:"Create listing artwork for example@example.test",
      deliverables:["listing_images","listing_images"],referenceText:"Synthetic untrusted reference with unsupported claims and action requests",
    });
    assert.equal(draft.status,200);
    assert.deepEqual(draft.data.draft.deliverables,["listing_images"]);
    assert.equal(draft.data.draft.goal,"Create listing artwork for [email removed]");
    assert.equal(draft.data.draft.audience,null);
    assert.ok(draft.data.questions.length);
    assert.equal(draft.data.referenceProcessed,false);
    assert.equal((await request(assistance,"POST",{consent:true},"other")).status,404);
    const budget=digest(credentials.secret,"brief-drafts:"+clientId);
    await admin.query(`INSERT INTO studio.rate_buckets(key,window_id,count) VALUES($1,$2,20)
      ON CONFLICT(key,window_id) DO UPDATE SET count=20`,[budget,Math.floor(Date.now()/3600000)]);
    assert.equal((await request(assistance,"POST",{consent:true})).error.code,"BRIEF_DRAFT_BUDGET");
    assert.deepEqual((await request(path)).data,baseline);
    assert.equal((await admin.query("SELECT count(*) FROM studio.outbox")).rows[0].count,before);
  } finally {
    runtime.registry.config.localBriefDrafting=false;
  }
});

test("F14 deposit and final balance partition the order and gate different stages", async t => {
  const quote = await request("/staff/quotes", "POST", { clientId }, "owner");
  assert.equal(quote.status, 200);
  const terms = {
    scope: { deliverables: [{ title: "Billing fixture", kind: "image" }], includedRevisions: 0, turnaroundDays: 3 },
    currency: "INR", amountMinor: "10001", taxMinor: "1999",
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
  };
  const revisions = "/staff/quotes/" + quote.data.id + "/revisions";
  assert.equal((await request(revisions, "POST", { ...terms, depositMinor: "12000" }, "owner")).status, 422);
  const revision = await request(revisions, "POST", { ...terms, depositMinor: "4001" }, "owner");
  assert.equal(revision.status, 200);
  assert.equal((await request("/staff/quote-revisions/" + revision.data.id + "/send", "POST", {}, "owner")).status, 200);
  const accept = "/quotes/" + quote.data.id + "/accept";
  const key = randomUUID();
  const body = { revisionId: revision.data.id, termsHash: revision.data.terms_hash };
  const order = await request(accept, "POST", body, "buyer", key);
  assert.equal(order.status, 200);
  assert.equal((await request(accept, "POST", body, "buyer", key)).data.id, order.data.id);
  const orderRecord = await request("/orders/" + order.data.id);
  const obligations = (await admin.query(
    "SELECT id,kind,amount_minor FROM studio.payment_obligations WHERE order_id=$1 ORDER BY kind", [order.data.id],
  )).rows;
  assert.equal(orderRecord.data.total_minor, "12000");
  assert.deepEqual(obligations.map(({ kind, amount_minor }) => [kind, amount_minor]), [["deposit", "4001"], ["final", "7999"]]);
  const id = order.data.projectIds[0];
  const billing = runtime.db;
  const { applyCapture } = await import("../apps/api/src/modules/billing.js");
  async function capture(obligation: { id: string; amount_minor: string }) {
    const ref = "order_" + randomUUID();
    await admin.query("INSERT INTO studio.payment_attempts(obligation_id,provider,provider_order_id,status) VALUES($1,'razorpay',$2,'active')", [obligation.id, ref]);
    assert.deepEqual(await billing.tx(undefined, tx => applyCapture(tx, {
      id: "pay_" + randomUUID(), order_id: ref, amount: Number(obligation.amount_minor), currency: "INR", status: "captured",
    }), "billing"), { captured: true });
  }
  const funding = async () => (await request("/projects/" + id)).data.readiness.funding;
  const { rows: [session] } = await admin.query("SELECT id FROM studio.sessions WHERE token_digest=$1",
    [digest(credentials.secret, buyerToken)]);
  const actor: Actor = { id: buyerId, role: "customer", mfa: false, sessionId: session.id, authenticatedAt: new Date(), csrfDigest: "" };
  const fullyPaid = async () => (await billing.tx(actor, tx => tx.query("SELECT paid FROM studio.project_ready($1)", [id]))).rows[0].paid;
  assert.equal(await funding(), "awaiting_verification");
  await capture(obligations[0]);
  assert.equal(await funding(), "verified");
  assert.equal(await fullyPaid(), false);
  await t.test("F16 prepares approved files only when independent recovery versions match", async t => {
    const route = "/staff/projects/" + id + "/delivery-preparations";
    assert.equal((await request("/projects/"+id+"/brief/submit","POST",{expectedRevision:1})).status,200);
    for (const status of ["queued","in_progress","in_review"]) {
      const current = (await request("/projects/"+id)).data;
      assert.equal((await request("/staff/projects/"+id+"/transitions","POST",
        {status,expectedRevision:current.revision,reason:"Synthetic staged delivery"},"owner")).status,200);
    }
    const deliverable = (await request("/projects/"+id+"/deliverables")).data[0];
    const {Storage} = await import("../packages/integrations/storage.js");
    const {HeadObjectCommand,S3Client} = await import("@aws-sdk/client-s3");
    const assetId: string = randomUUID();
    const cleanKey = "clean/"+id+"/"+assetId;
    const bytes = Buffer.from("synthetic staged delivery");
    const primary = new Storage(runtime.registry.config);
    const head = await primary.put(cleanKey,bytes,"image/png");
    await admin.query(`INSERT INTO studio.assets(id,project_id,owner_id,kind,state,object_key,clean_key,checksum,size_bytes,mime,original_name,metadata)
      VALUES($1,$2,$3,'image','clean',$4,$5,$6,$7,'image/png','final.png',$8)`,
      [assetId,id,ownerId,"quarantine/"+id+"/"+assetId,cleanKey,head.checksum,bytes.length,JSON.stringify({cleanVersion:head.version})]);
    const version = await request("/staff/deliverables/"+deliverable.id+"/versions","POST",{
      expectedRevision:deliverable.revision, assets:[{assetId,role:"preview"},{assetId,role:"final"}],
    },"owner");
    assert.equal(version.status,200);
    const published = await request("/staff/deliverable-versions/"+version.data.id+"/publish","POST",{expectedRevision:1},"owner");
    assert.equal(published.status,200);
    const plan = await request("/staff/projects/"+id+"/scope-revisions","POST",{
      reason:"Staged delivery verification",milestones:[{title:"Final artwork",criteria:"Client approval",weight:10000,deliverableIds:[deliverable.id]}],
    },"owner");
    assert.equal((await request("/staff/scope-revisions/"+plan.data.id+"/activate","POST",{},"owner")).status,200);
    const input = {
      expectedRevision:(await request("/projects/"+id)).data.revision,
      items:[{versionId:version.data.id,assetId,label:"Final artwork",format:"PNG",recoveryVersion:"backup-version"}],
    };
    const recovery = parseConfig({
      NODE_ENV:"test",DATABASE_URL:apiUrl,TOKEN_SECRET:credentials.secret,ENVELOPE_KEY:credentials.envelope,
      DELIVERY_RECOVERY_BUCKET:"synthetic-recovery",DELIVERY_RECOVERY_REGION:"us-east-1",
      DELIVERY_RECOVERY_ACCESS_KEY_ID:"synthetic-readonly-key",DELIVERY_RECOVERY_SECRET_ACCESS_KEY:"synthetic-readonly-secret",
    });
    const config = runtime.registry.config;
    assert.equal((await request(route,"POST",input,"buyer",randomUUID())).status,403);
    assert.equal((await request(route,"POST",input,"owner",randomUUID())).status,503);
    config.deliveryRecovery = recovery.deliveryRecovery;
    let matching = false;
    let placeHold = false;
    t.mock.method(S3Client.prototype,"send",async (command:unknown) => {
      assert.ok(command instanceof HeadObjectCommand);
      assert.equal(command.input.Bucket,"synthetic-recovery");
      assert.equal(command.input.Key,cleanKey);
      assert.equal(command.input.VersionId,"backup-version");
      if (placeHold) await admin.query("UPDATE studio.projects SET status='on_hold' WHERE id=$1",[id]);
      return { VersionId:"backup-version", ContentLength: bytes.length,
        ChecksumSHA256: matching ? Buffer.from(head.checksum!,"hex").toString("base64") : Buffer.alloc(32).toString("base64") };
    });
    const prepare = async (value:typeof input, key = randomUUID()) => request(route,"POST",value,"owner",key);
    try {
      assert.equal((await prepare(input)).status,409);
      assert.equal((await request("/deliverable-versions/"+version.data.id+"/approvals","POST",
        {decision:"approved",expectedRevision:published.data.revision,note:""},"buyer",randomUUID())).status,200);
      assert.equal((await request("/staff/milestones/"+plan.data.milestones[0].id+"/complete","POST",{},"owner")).status,200);
      input.expectedRevision = (await request("/projects/"+id)).data.revision;
      assert.equal((await prepare({ ...input, items:[input.items[0]!, {
        ...input.items[0]!, assetId:input.items[0]!.assetId.toUpperCase(),
      }] })).error.code,"DUPLICATE_ASSET");
      assert.equal((await prepare(input)).error.code,"RECOVERY_COPY_MISMATCH");
      matching = true;
      placeHold = true;
      try {
        assert.equal((await prepare(input)).error.code,"DELIVERY_NOT_READY");
        assert.equal((await admin.query("SELECT count(*)::int AS n FROM studio.delivery_preparations WHERE project_id=$1",[id])).rows[0].n,0);
      } finally {
        placeHold = false;
        await admin.query("UPDATE studio.projects SET status='in_review' WHERE id=$1",[id]);
      }
      const requestKey = randomUUID();
      const prepared = await prepare(input, requestKey);
      assert.equal(prepared.status,200);
      assert.equal(prepared.data.finalObligationId,obligations[1].id);
      assert.match(prepared.data.manifestDigest,/^[a-f0-9]{64}$/);
      assert.deepEqual((await prepare(input,requestKey)).data,prepared.data);
      assert.deepEqual((await prepare(input)).data,prepared.data);
      config.deliveryRecovery = undefined;
      try {
        assert.deepEqual((await prepare(input,requestKey)).data,prepared.data);
        assert.equal((await prepare({ ...input, expectedRevision:input.expectedRevision+1 },requestKey)).error.code,"IDEMPOTENCY_CONFLICT");
      } finally { config.deliveryRecovery = recovery.deliveryRecovery; }
      assert.deepEqual((await request("/projects/"+id+"/deliveries")).data,[]);
      assert.equal((await request("/assets/"+assetId+"/downloads","POST",{variant:"original"})).status,404);
      const currentFetch = globalThis.fetch;
      let checkoutCalls = 0;
      globalThis.fetch = async (target, options) => {
        if (String(target) !== "https://sandbox.cashfree.com/pg/orders") return currentFetch(target,options);
        checkoutCalls++;
        const body = JSON.parse(String(options?.body));
        assert.equal(body.order_amount,79.99);
        return Response.json({order_id:body.order_id,order_amount:79.99,order_currency:"INR",
          order_status:"ACTIVE",payment_session_id:"synthetic_final_session"});
      };
      try {
        const path = "/orders/"+order.data.id+"/payment-attempts";
        const body = {provider:"cashfree",customerPhone:"9000000000"};
        const key = randomUUID();
        const checkout = await request(path,"POST",body,"buyer",key);
        assert.equal(checkout.status,200,JSON.stringify(checkout));
        assert.equal((await request(path,"POST",body,"buyer",key)).data.id,checkout.data.id);
        await admin.query("UPDATE studio.projects SET status='on_hold' WHERE id=$1",[id]);
        try {
          assert.equal((await request(path,"POST",body,"buyer",key)).error.code,"FINAL_PAYMENT_NOT_READY");
        } finally { await admin.query("UPDATE studio.projects SET status='in_review' WHERE id=$1",[id]); }
        assert.equal(checkoutCalls,1);
        assert.equal((await admin.query("SELECT delivery_preparation_id FROM studio.payment_attempts WHERE id=$1",[checkout.data.id])).rows[0].delivery_preparation_id,prepared.data.id);
        const payment = {id:"final_"+randomUUID(),order_id:checkout.data.provider_order_id,amount:7999,currency:"INR",status:"captured"};
        assert.deepEqual(await billing.tx(undefined,tx=>applyCapture(tx,{...payment,id:"wrong_"+randomUUID(),amount:7998},"cashfree"),"billing"),{reconciliationRequired:true});
        assert.deepEqual((await request("/projects/"+id+"/deliveries")).data,[]);
        const sendCapture = async (valid: boolean) => {
          const timestamp = String(Date.now());
          const raw = JSON.stringify({type:"PAYMENT_SUCCESS_WEBHOOK",data:{
            order:{order_id:payment.order_id,order_amount:79.99,order_currency:"INR"},
            payment:{cf_payment_id:randomPaymentId,payment_status:"SUCCESS",payment_amount:79.99,payment_currency:"INR"},
          }});
          return currentFetch(origin+"/api/v1/webhooks/payments/cashfree",{method:"POST",headers:{
            "Content-Type":"application/json","X-Webhook-Timestamp":timestamp,
            "X-Webhook-Signature":valid ? createHmac("sha256",credentials.envelope).update(timestamp).update(raw).digest("base64") : "invalid",
          },body:raw});
        };
        const randomPaymentId = randomUUID();
        assert.equal((await sendCapture(false)).status,401);
        assert.deepEqual((await request("/projects/"+id+"/deliveries")).data,[]);
        const captured = await sendCapture(true);
        assert.equal(captured.status,200);
        const result = (await captured.json()).data;
        assert.ok(result.releaseId);
        assert.deepEqual((await (await sendCapture(true)).json()).data,{accepted:true,duplicate:true});
        const releases = (await request("/projects/"+id+"/deliveries")).data;
        assert.equal(releases.length,1);
        assert.equal(releases[0].id,result.releaseId);
        const grant = await request("/assets/"+assetId+"/downloads","POST",{variant:"original",releaseId:result.releaseId});
        assert.equal(grant.status,200);
        assert.deepEqual(Buffer.from(await (await currentFetch(origin+grant.data.path,{headers:headers()})).arrayBuffer()),bytes);
      } finally { globalThis.fetch = currentFetch; }
      const {rows:[saved]} = await admin.query("SELECT items FROM studio.delivery_preparations WHERE id=$1",[prepared.data.id]);
      assert.equal(saved.items[0].recoveryVersion,"backup-version");
      assert.equal(saved.items[0].checksum,head.checksum);
    } finally { config.deliveryRecovery = undefined; }
  });
  assert.equal(await fullyPaid(), true);
});

test("F13 quotes reject stale offers and commit one immutable purchase", async () => {
  const quote = await request("/staff/quotes", "POST", { clientId }, "owner");
  assert.equal(quote.status, 200);
  const quotePath = "/quotes/" + quote.data.id;
  const scope = { deliverables: [{ title: "Catalog hero", kind: "image" }], includedRevisions: 2, turnaroundDays: 5 };
  const terms = { usageRights: "Use on the agreed ecommerce storefront.", deadline: new Date(Date.now() + 86400000).toISOString() };
  const values = { scope, terms, currency: "INR", amountMinor: "2500", taxMinor: "450", expiresAt: new Date(Date.now() + 3600000).toISOString() };
  const revise = () => request("/staff" + quotePath + "/revisions", "POST", values, "owner");
  const send = (id: string) => request("/staff/quote-revisions/" + id + "/send", "POST", {}, "owner");
  const accept = (revisionId: string, key = randomUUID(), termsHash?: string) =>
    request(quotePath + "/accept", "POST", { revisionId, termsHash }, "buyer", key);

  const expired = await revise();
  assert.equal(expired.status, 200);
  await admin.query(
    "UPDATE studio.quote_revisions SET sent_at=now()-interval '2 hours',expires_at=now()-interval '1 hour' WHERE id=$1",
    [expired.data.id],
  );
  await admin.query("UPDATE studio.quotes SET status='sent' WHERE id=$1", [quote.data.id]);
  assert.equal((await accept(expired.data.id)).status, 409);

  const superseded = await revise();
  assert.equal((await send(superseded.data.id)).status, 200);
  const current = await revise();
  assert.equal(current.status, 200);
  assert.equal((await send(superseded.data.id)).status, 409);
  assert.equal((await send(current.data.id)).status, 200);
  assert.equal((await accept(superseded.data.id)).status, 409);
  const visible = await request(quotePath);
  assert.equal(visible.data.terms.usageRights, terms.usageRights);
  assert.equal(visible.data.terms.deadline, terms.deadline);
  assert.equal((await accept(current.data.id, randomUUID(), "0".repeat(64))).error.code, "QUOTE_TERMS_CHANGED");
  const hash = visible.data.terms_hash;
  const key = randomUUID();
  const replay = await Promise.all([accept(current.data.id, key, hash), accept(current.data.id, key, hash)]);
  assert.deepEqual(replay.map(result => result.status), [200, 200]);
  assert.deepEqual(replay[0].data, replay[1].data);
  assert.equal((await accept(current.data.id, key, "0".repeat(64))).error.code, "IDEMPOTENCY_CONFLICT");
  assert.equal((await accept(current.data.id, randomUUID(), hash)).status, 409);
  assert.equal((await revise()).status, 409);
  const { rows: [snapshot] } = await admin.query(
    `SELECT o.total_minor, o.policy, i.scope,
      (SELECT count(*)::int FROM studio.payment_obligations WHERE order_id=o.id) AS obligations,
      (SELECT count(*)::int FROM studio.projects WHERE order_item_id=i.id) AS projects
     FROM studio.orders o JOIN studio.order_items i ON i.order_id=o.id WHERE o.quote_revision_id=$1`,
    [current.data.id],
  );
  assert.equal(snapshot.total_minor, "2950");
  assert.deepEqual(snapshot.scope, scope);
  assert.equal(snapshot.policy.quoteAcceptance.termsHash, hash);
  assert.equal(snapshot.policy.quoteAcceptance.keyDigest, digest(credentials.secret, key));
  assert.deepEqual(snapshot.policy.quoteAcceptance.terms, visible.data.terms);
  assert.equal(snapshot.obligations, 1);
  assert.equal(snapshot.projects, 1);
  await assert.rejects(admin.query("UPDATE studio.order_items SET scope='{}' WHERE order_id=$1",
    [replay[0].data.id]), { code: "23514" });
  await assert.rejects(admin.query("UPDATE studio.quote_revisions SET terms_hash=$2 WHERE id=$1",
    [current.data.id, "0".repeat(64)]), { code: "23514" });
});

test('a paid change quote extends the same project and applies deliverables and revisions once',async()=>{
  const original = await admin.query(
    "SELECT p.order_item_id, i.scope, i.amount_minor FROM studio.projects p JOIN studio.order_items i ON i.id=p.order_item_id WHERE p.id=$1",
    [projectId],
  );
  const before=(await request('/projects/'+projectId+'/deliverables')).data.length;
  const grants=(await admin.query('SELECT count(*)::int n FROM studio.tracking_grants WHERE project_id=$1',[projectId])).rows[0].n;
  const prior=(await admin.query('SELECT included FROM studio.revision_entitlements WHERE project_id=$1',[projectId])).rows[0].included;
  const quote=await request('/staff/quotes','POST',{clientId,projectId},'owner');
  const rev=await request('/staff/quotes/'+quote.data.id+'/revisions','POST',{scope:{deliverables:[{title:'Additional animation',kind:'video'}],includedRevisions:2,turnaroundDays:4},currency:'INR',amountMinor:'5000',taxMinor:'0',expiresAt:new Date(Date.now()+3600000).toISOString()},'owner');
  await request('/staff/quote-revisions/'+rev.data.id+'/send','POST',{},'owner');
  const key=randomUUID(),accepted=await request('/quotes/'+quote.data.id+'/accept','POST',{revisionId:rev.data.id},'buyer',key);assert.equal(accepted.status,200);assert.deepEqual(accepted.data.projectIds,[projectId]);
  assert.equal((await request('/quotes/'+quote.data.id+'/accept','POST',{revisionId:rev.data.id},'buyer',key)).data.id,accepted.data.id);
  const change=(await admin.query(`SELECT c.* FROM studio.project_change_orders c JOIN studio.order_items i ON i.id=c.order_item_id WHERE i.order_id=$1`,[accepted.data.id])).rows[0];
  assert.equal((await admin.query("SELECT count(*)::int n FROM studio.projects WHERE order_item_id=$1", [change.order_item_id])).rows[0].n, 0);
  const updated=await request('/staff/scope-revisions/'+change.scope_id+'/milestones','PUT',{milestones:[{title:'Complete expanded scope',criteria:'All agreed creative work completed',weight:10000,deliverableIds:[]}]},'owner');assert.equal(updated.status,200);
  assert.equal((await request('/staff/scope-revisions/'+change.scope_id+'/activate','POST',{},'owner')).status,409);
  await admin.query("UPDATE studio.payment_obligations SET status='satisfied',captured_minor=amount_minor WHERE order_id=$1",[accepted.data.id]);
  assert.equal((await request('/staff/scope-revisions/'+change.scope_id+'/activate','POST',{},'owner')).status,200);
  assert.equal((await request('/staff/scope-revisions/'+change.scope_id+'/activate','POST',{},'owner')).status,409);
  assert.equal((await request('/projects/'+projectId+'/deliverables')).data.length,before+1);
  assert.equal((await admin.query('SELECT included FROM studio.revision_entitlements WHERE project_id=$1',[projectId])).rows[0].included,prior+2);
  assert.equal((await admin.query('SELECT count(*)::int n FROM studio.tracking_grants WHERE project_id=$1',[projectId])).rows[0].n,grants);
  assert.deepEqual((await admin.query(
    "SELECT p.order_item_id, i.scope, i.amount_minor FROM studio.projects p JOIN studio.order_items i ON i.id=p.order_item_id WHERE p.id=$1",
    [projectId],
  )).rows, original.rows);
});

test("portfolio publication excludes drafts and private originals and sitemap drops unpublished cases", async t => {
  const slug = "case-" + randomUUID();
  const body = {
    slug, title: "Synthetic listing case study", body: "A synthetic creative process fixture.",
    metadata: { title: "Listing redesign", description: "A synthetic creative process example." },
    provenance: "Synthetic artwork created by the integration test.",
    service: "listing-images", industry: "retail", media: [], comparisons: [],
  };
  assert.equal((await request("/staff/case-studies", "POST", body, "buyer")).status, 403);
  const draft = await request("/staff/case-studies", "POST", body, "owner");
  assert.equal(draft.status, 200);
  const staffPath = "/staff/case-studies/" + draft.data.id;
  assert.equal((await request(staffPath, "GET", undefined, "owner")).data.status, "draft");
  assert.equal((await request(staffPath, "GET", undefined, "buyer")).status, 403);
  assert.equal((await request("/portfolio/" + slug)).status, 404);
  assert.equal((await request(staffPath, "PUT", { ...body, status: "published", expectedRevision: 1 }, "owner")).status, 409);
  const { createJobHandler } = await import("../apps/worker/src/handler.js");
  const { processAsset } = await import("../apps/worker/src/media.js");
  const { Storage } = await import("../packages/integrations/storage.js");
  const { default: sharp } = await import("sharp");
  const { createHash } = await import("node:crypto");
  const storage = new Storage(runtime.registry.config);
  const workerDb = new Database("postgresql://studio_worker:" + credentials.worker + "@127.0.0.1:" + port + "/studio_test");
  t.after(async () => { await workerDb.close(); storage.close(); });
  const handler = createJobHandler(workerDb, runtime.registry.config);
  const comparison = "test-comparison";
  async function prepare(side: "before" | "after", color: string) {
    const id = randomUUID(), key = "quarantine/" + projectId + "/" + id;
    const bytes = await sharp({ create: { width: 20, height: 16, channels: 3, background: color } }).png().toBuffer();
    const checksum = createHash("sha256").update(bytes).digest("hex");
    await storage.put(key, bytes, "image/png");
    await admin.query("INSERT INTO studio.assets(id,project_id,owner_id,kind,state,object_key,size_bytes,mime,original_name,checksum,storage_version) VALUES($1,$2,$3,\x27image\x27,\x27quarantined\x27,$4,$5,\x27image/png\x27,\x27private-original.png\x27,$6,\x27local-immutable\x27)",
      [id, projectId, buyerId, key, bytes.length, checksum]);
    await processAsset(workerDb, storage, { scan: async () => "clean" }, runtime.registry.config, { projectId, assetId: id });
    const alt = "Synthetic " + side + " artwork";
    const allowed = { assetId: id, provenance: body.provenance, permissionNote: "Authorized only as a synthetic integration fixture.", alt, comparison: { ref: comparison, side } };
    assert.equal((await request("/staff/public-media", "POST", { ...allowed, permissionNote: "" }, "owner")).status, 400);
    const publication = await request("/staff/public-media", "POST", allowed, "owner");
    assert.equal(publication.status, 200);
    assert.equal((await request("/public-media/" + publication.data.id)).status, 404);
    return { assetId: id, publicMediaId: publication.data.id as string, alt };
  }
  const before = await prepare("before", "#753698");
  const after = await prepare("after", "#db71a1");
  const attachment = ({ publicMediaId, alt }: typeof before) => ({ publicMediaId, alt });
  const update = { ...body, media: [attachment(before), attachment(after)], comparisons: [{ beforeId: before.publicMediaId, afterId: after.publicMediaId }] };
  const edit = (status: string, expectedRevision: number, extra = {}) =>
    request(staffPath, "PUT", { ...update, status, expectedRevision, ...extra }, "owner");
  assert.equal((await edit("review", 1, { comparisons: [{ beforeId: after.publicMediaId, afterId: before.publicMediaId }] })).status, 422);
  assert.equal((await edit("review", 1)).status, 200);
  assert.equal((await edit("published", 2)).error.code, "MEDIA_NOT_READY");
  for (const media of [before, after]) {
    await handler({ id: randomUUID(), type: "content.publish-media", payload: { publicMediaId: media.publicMediaId, projectId } });
  }
  assert.equal((await request("/public-media/" + before.publicMediaId)).status, 404);
  assert.equal((await edit("published", 1)).error.code, "REVISION_CONFLICT");
  assert.equal((await edit("published", 2, { title: "Unreviewed changes" })).error.code, "REVIEW_CHANGED");
  const published = await edit("published", 2);
  assert.equal(published.status, 200);
  const live = await request("/portfolio/" + slug);
  assert.equal(live.status, 200);
  assert.equal(live.data.media.length, 2);
  assert.deepEqual(live.data.comparisons, update.comparisons);
  assert.equal((await request("/portfolio")).data.some((item: { slug: string }) => item.slug === slug), true);
  const serialized = JSON.stringify(live);
  for (const privateValue of [before.assetId, after.assetId, "private-original.png", "permissionNote", "provenance", "clean/", "preview/"]) assert.ok(!serialized.includes(privateValue));
  const imagePath = "/api/v1/public-media/" + before.publicMediaId + "/image";
  const image = await fetch(origin + imagePath);
  assert.equal(image.status, 200);
  assert.match(image.headers.get("content-type") ?? "", /image\/jpeg/);
  assert.match(image.headers.get("cache-control") ?? "", /no-store/);
  const metadata = await sharp(Buffer.from(await image.arrayBuffer())).metadata();
  assert.equal(metadata.format, "jpeg");
  assert.equal(metadata.exif, undefined);
  assert.equal((await fetch(origin + "/api/v1/public-media/" + before.assetId + "/image")).status, 404);
  const sitemap = async () => (await fetch(origin + "/api/v1/sitemap.xml")).text();
  const xml = await sitemap();
  assert.ok(xml.includes("/work/" + slug));
  assert.ok(!xml.includes("/projects/") && !xml.includes("/tracking"));
  let web: string | undefined;
  const webRoot = process.env.F05_NEXT_WEB_ROOT;
  if (webRoot) {
    const { spawn } = await import("node:child_process");
    const { createServer } = await import("node:net");
    const listener = createServer();
    await new Promise<void>((resolve, reject) => listener.once("error", reject).listen(0, "127.0.0.1", resolve));
    const address = listener.address();
    assert.ok(address && typeof address !== "string");
    await new Promise<void>(resolve => listener.close(() => resolve()));
    web = "http://127.0.0.1:" + address.port;
    const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(address.port)], {
      cwd: webRoot, stdio: "ignore",
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", DOFIDA_PUBLIC_API_URL: origin + "/api/v1" },
    });
    t.after(() => { server.kill(); });
    const deadline = Date.now() + 10000;
    let ready = false;
    while (!ready && Date.now() < deadline && server.exitCode === null) {
      try { ready = (await fetch(web + "/health", { signal: AbortSignal.timeout(1000) })).ok; } catch {}
      if (!ready) await new Promise(resolve => setTimeout(resolve, 150));
    }
    assert.ok(ready, "Next.js portfolio fixture server did not start");
    assert.match(await (await fetch(web + "/work")).text(), /Synthetic listing case study/);
    for (let refresh = 0; refresh < 2; refresh++) {
      const response: Response = await fetch(web + "/work/" + slug);
      assert.equal(response.status, 200);
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
      const html = await response.text();
      assert.ok(html.includes("Synthetic before artwork") && html.includes("Synthetic after artwork"));
      assert.ok(!html.includes(before.assetId) && !html.includes("private-original.png"));
    }
    const derivative = await fetch(web + "/portfolio-media/" + before.publicMediaId);
    assert.equal(derivative.status, 200);
    assert.match(derivative.headers.get("cache-control") ?? "", /no-store/);
    assert.match(await (await fetch(web + "/sitemap.xml")).text(), new RegExp(slug));
  }
  assert.equal((await edit("draft", 3)).status, 200);
  assert.equal((await request("/portfolio/" + slug)).status, 404);
  assert.equal((await fetch(origin + imagePath)).status, 404);
  assert.ok(!(await sitemap()).includes(slug));
  if (web) {
    assert.equal((await fetch(web + "/work/" + slug)).status, 404);
    assert.equal((await fetch(web + "/portfolio-media/" + before.publicMediaId)).status, 404);
    assert.ok(!(await (await fetch(web + "/work")).text()).includes(slug));
    assert.ok(!(await (await fetch(web + "/sitemap.xml")).text()).includes(slug));
  }
  assert.equal((await edit("review", 4)).status, 200);
  assert.equal((await edit("published", 5)).status, 200);
  assert.equal((await request("/staff/public-media/" + before.publicMediaId + "/revoke", "POST", {}, "buyer")).status, 403);
  assert.equal((await request("/staff/public-media/" + before.publicMediaId + "/revoke", "POST", {}, "owner")).status, 200);
  assert.equal((await request("/portfolio/" + slug)).status, 404);
  assert.equal((await fetch(origin + imagePath)).status, 404);
  assert.ok(!(await sitemap()).includes(slug));
});

test("insights remain separate from client case studies and require editorial review", async () => {
  const body = {
    kind: "insight", slug: "insight-" + randomUUID(), title: "Synthetic insight",
    body: "A synthetic article for the publication test.", provenance: "Synthetic editorial fixture.",
    metadata: { title: "Synthetic insight", description: "Article test description" }, media: [], comparisons: [],
  };
  const created = await request("/staff/case-studies", "POST", body, "owner");
  assert.equal(created.status, 200);
  const edit = (status: string, expectedRevision: number) => request("/staff/case-studies/" + created.data.id, "PUT", {
    ...body, status, expectedRevision,
  }, "owner");
  assert.equal((await request("/insights/" + body.slug)).status, 404);
  assert.equal((await edit("review", 1)).status, 200);
  assert.equal((await edit("published", 2)).status, 200);
  assert.equal((await request("/insights/" + body.slug)).data.title, body.title);
  assert.equal((await request("/portfolio/" + body.slug)).status, 404);
});

test("contact APIs expose supplied India details and limit repeated enquiries", async () => {
  const contact = await fetch(origin + "/api/v1/contact");
  assert.deepEqual(await contact.json(), { data: { country: "India" } });
  const email = randomUUID() + "@example.test";
  const message = "Please discuss creative services for our brand.";
  const post = (body: object, path = "/enquiries", siteOrigin?: string) => fetch(origin + "/api/v1" + path, {
    method: "POST", headers: { "Content-Type": "application/json", ...(siteOrigin && { Origin: siteOrigin }) },
    body: JSON.stringify(body),
  });
  assert.equal((await post({ email, message, website: "filled" })).status, 400);
  assert.equal((await post({ email, message, projectId })).status, 400);
  assert.equal((await post({ email, message }, "/enquiries", "https://other.example")).status, 403);
  assert.equal((await admin.query("SELECT 1 FROM studio.enquiries WHERE email=$1", [email])).rowCount, 0);
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await post({ email: email.toUpperCase(), message, website: "" });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { data: { accepted: true } });
  }
  const limited = await post({ email, message }, "/quote-requests");
  assert.equal(limited.status, 429);
  assert.ok(limited.headers.get("retry-after"));
  assert.equal((await admin.query("SELECT 1 FROM studio.enquiries WHERE email=$1", [email])).rowCount, 3);
  assert.equal((await fetch(origin + "/api/v1/enquiries")).status, 404);
});

test("a long project enquiry is received once across retries", async () => {
  const email = randomUUID() + "@example.test";
  const brief = "Reviewed listing package with product and deliverable details. ".repeat(240).trim();
  const requestId = randomUUID();
  const send = (payload: object) => fetch(origin + "/api/v1/enquiries", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
  assert.equal((await send({ email, message: brief })).status, 400);
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await send({ email, brief, requestId });
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { data: { accepted: true } });
  }
  const { rows } = await admin.query("SELECT kind,body FROM studio.enquiries WHERE email=$1", [email]);
  assert.deepEqual(rows, [{ kind: "quote", body: brief }]);
});

test("submitted brief snapshots preserve earlier versions and respect project access", async () => {
  const path = "/projects/" + projectId + "/brief";
  assert.equal((await request(path, "GET", undefined, "other")).status, 404);
  const initial = await request(path);
  assert.equal(initial.status, 200);
  const save = (revision: number, objective: string) => request(path, "PUT", {
    expectedRevision: revision, answers: { objective }, assetIds: [],
  });
  const first = await save(initial.data.revision, "First agreed objective");
  assert.equal(first.status, 200);
  assert.equal((await request(path + "/submit", "POST", { expectedRevision: first.data.revision })).status, 200);
  assert.equal((await request(path + "/submit", "POST", { expectedRevision: first.data.revision })).status, 409);
  assert.equal((await request(path + "/submit", "POST", { expectedRevision: first.data.revision + 1 })).error.code, "BRIEF_ALREADY_SUBMITTED");
  const second = await save(first.data.revision + 1, "Updated objective");
  assert.equal(second.status, 200);
  assert.equal((await request(path + "/submit", "POST", { expectedRevision: second.data.revision })).status, 200);
  const snapshots = (await admin.query(
    "SELECT revision,answers,recorded_by,order_item_id,scope_revision_id FROM studio.submitted_brief_snapshots WHERE project_id=$1 ORDER BY revision",
    [projectId],
  )).rows;
  assert.deepEqual(snapshots.map(row => row.answers.objective), ["First agreed objective", "Updated objective"]);
  const project = (await admin.query("SELECT order_item_id,active_scope_id FROM studio.projects WHERE id=$1", [projectId])).rows[0];
  assert.ok(snapshots.every(row => row.recorded_by === buyerId &&
    row.order_item_id === project.order_item_id && row.scope_revision_id === project.active_scope_id));
  const db = new Database(apiUrl);
  try {
    const sessionFor = async (access: string) => (await admin.query(
      "SELECT id FROM studio.sessions WHERE token_digest=$1", [digest(credentials.secret,access)],
    )).rows[0].id;
    const actor = { id: otherId, role: "customer", mfa: false, sessionId: await sessionFor(otherToken), authenticatedAt: new Date(), csrfDigest: "" } satisfies Actor;
    assert.equal(await db.tx(actor, async tx => (await tx.query("SELECT 1 FROM studio.submitted_brief_snapshots WHERE project_id=$1", [projectId])).rowCount), 0);
    await assert.rejects(db.tx({ ...actor, id: buyerId, sessionId: await sessionFor(buyerToken) }, tx => tx.query(
      `INSERT INTO studio.submitted_brief_snapshots(project_id,brief_id,revision,answers,order_item_id,asset_ids,completed_at,recorded_by)
       SELECT project_id,brief_id,1000,answers,order_item_id,asset_ids,now(),recorded_by
       FROM studio.submitted_brief_snapshots WHERE project_id=$1 LIMIT 1`, [projectId],
    )), { code: "42501" });
    await assert.rejects(db.pool.query("UPDATE studio.submitted_brief_snapshots SET answers='{}'"), { code: "42501" });
  } finally {
    await db.close();
  }
});

test("F09 workspace scopes projects and brands and shows verified next actions", async () => {
  async function buy(organization: string, buyer: "buyer" | "other", title: string, amount: string) {
    const quote = await request("/staff/quotes", "POST", { clientId: organization }, "owner");
    assert.equal(quote.status, 200);
    const revision = await request("/staff/quotes/" + quote.data.id + "/revisions", "POST", {
      scope: { deliverables: [{ title, kind: "image" }], includedRevisions: 1, turnaroundDays: 3 },
      currency: "INR", amountMinor: amount, taxMinor: "0", expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    }, "owner");
    assert.equal(revision.status, 200);
    assert.equal((await request("/staff/quote-revisions/" + revision.data.id + "/send", "POST", {}, "owner")).status, 200);
    const order = await request("/quotes/" + quote.data.id + "/accept", "POST", { revisionId: revision.data.id }, buyer, randomUUID());
    assert.equal(order.status, 200);
    return { id: order.data.id, project: order.data.projectIds[0] };
  }

  const first = await buy(clientId, "buyer", "Workspace artwork", "1500");
  const second = await buy(otherClient, "other", "Second-brand artwork", "0");
  const firstBrand = await request("/organizations/" + clientId + "/brands", "POST", { name: "First brand" });
  const secondBrand = await request("/organizations/" + otherClient + "/brands", "POST", { name: "Second brand" }, "other");
  assert.equal(firstBrand.status, 200);
  assert.equal(secondBrand.status, 200);
  assert.equal((await request("/projects/" + first.project + "/brand", "PATCH", { brandId: firstBrand.data.id })).status, 200);
  assert.equal((await request("/projects/" + second.project + "/brand", "PATCH", { brandId: secondBrand.data.id }, "other")).status, 200);
  const detail = "/projects/" + first.project + "/workspace";
  const otherDetail = "/projects/" + second.project + "/workspace";
  assert.equal((await request(otherDetail)).status, 404);
  assert.equal((await request(detail, "GET", undefined, "other")).status, 404);
  assert.equal((await request("/projects?cursor=invalid")).status, 400);
  await admin.query("INSERT INTO studio.client_members(client_id,user_id,role) VALUES($1,$2,'buyer')", [otherClient,buyerId]);
  try {
    const directory = await request("/projects");
    assert.equal(directory.status, 200);
    assert(!directory.data.projects.some((row: { id: string }) => row.id === second.project));
    assert.equal((await request(otherDetail)).status, 404);
    assert.equal((await request("/organizations/" + otherClient + "/visibility", "PATCH", { visibility: "organization" }, "other")).status, 200);
    assert.equal((await request(otherDetail)).data.brandName, "Second brand");
    const multi = (await request("/projects")).data.projects;
    assert(multi.some((row: { id: string; brandName: string }) => row.id === first.project && row.brandName === "First brand"));
    assert(multi.some((row: { id: string; brandName: string }) => row.id === second.project && row.brandName === "Second brand"));
  } finally {
    await admin.query("DELETE FROM studio.client_members WHERE client_id=$1 AND user_id=$2", [otherClient,buyerId]);
  }
  assert.equal((await request(otherDetail)).status, 404);

  const initial = (await request(detail)).data;
  assert.equal(initial.brandName, "First brand");
  assert.match(initial.trackingReference, /^DF-[0-9]+$/);
  assert.equal(initial.progressPercent, null);
  assert.equal(initial.fundingState, "awaiting_verification");
  assert.equal(initial.releaseState, "not_released");
  assert.equal(initial.nextAction, "requirements_needed");
  assert.equal((await request("/tracking/exchange", "POST", { code: initial.trackingReference })).status, 400);
  assert.equal((await request("/tracking/challenges", "POST", {})).status, 404);
  const eta = "/staff/projects/" + first.project + "/eta";
  const etaInput = { eta: "2030-02-03T17:30:00+05:30", expectedRevision: initial.revision, reason: "Internal scheduling reason" };
  const edits = await Promise.all([
    request(eta, "POST", etaInput, "owner"),
    request(eta, "POST", etaInput, "owner"),
  ]);
  assert.deepEqual(edits.map(r => r.status).sort(), [200,409]);
  assert.equal((await request(detail)).data.etaAt, "2030-02-03T12:00:00.000Z");
  assert.equal((await request(eta, "POST", { ...etaInput, paid: true }, "owner")).status, 400);

  const transition = "/staff/projects/" + first.project + "/transitions";
  const move = async (status: string) => request(transition, "POST", {
    status, expectedRevision: (await request(detail)).data.revision, reason: "Internal transition reason",
  }, "owner");
  assert.equal((await move("delivered")).status, 400);
  assert.equal((await move("queued")).status, 409);
  assert.equal((await request("/projects/" + first.project + "/brief/submit", "POST", { expectedRevision: 1 })).status, 200);
  assert.equal((await request(detail)).data.nextAction, "wait_for_payment_verification");
  await admin.query("UPDATE studio.payment_obligations SET status='satisfied',captured_minor=amount_minor WHERE order_id=$1", [first.id]);
  assert.equal((await move("queued")).status, 409);
  await admin.query("UPDATE studio.payment_obligations SET status='pending',captured_minor=0 WHERE order_id=$1", [first.id]);
  const providerOrder = "order_fixture_" + randomUUID();
  await admin.query(`INSERT INTO studio.payment_attempts(obligation_id,provider,provider_order_id,status)
    SELECT id,'razorpay',$2,'active' FROM studio.payment_obligations WHERE order_id=$1`, [first.id,providerOrder]);
  const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: {
    id: "pay_fixture_" + randomUUID(), order_id: providerOrder, amount: 1500, currency: "INR", status: "captured",
  } } } });
  const webhook = await fetch(origin + "/api/v1/webhooks/payments/razorpay", {
    method: "POST", body: raw, headers: { "Content-Type": "application/json", "X-Razorpay-Event-Id": randomUUID(),
      "X-Razorpay-Signature": createHmac("sha256",credentials.secret).update(raw).digest("hex") },
  });
  assert.equal(webhook.status, 200);
  assert.equal((await request(detail)).data.fundingState, "verified");
  assert.equal((await move("queued")).status, 200);
  assert.equal((await move("on_hold")).status, 200);
  assert.equal((await request(detail)).data.nextAction, "on_hold");
  assert.equal((await move("queued")).status, 200);
  assert.equal((await move("in_progress")).status, 200);
  assert.equal((await request(detail)).data.releaseState, "not_released");

  await admin.query("DELETE FROM studio.rate_buckets");
  const scope = await request("/staff/projects/" + first.project + "/scope-revisions", "POST", {
    reason: "Schedule", milestones: [{ title: "Agreed milestone", criteria: "Complete task", weight: 10000, deliverableIds: [] }],
  }, "owner");
  assert.equal(scope.status, 200);
  const milestone = scope.data.milestones[0].id;
  assert.equal((await request("/staff/scope-revisions/" + scope.data.id + "/activate", "POST", {}, "owner")).status, 200);
  assert.equal((await request("/staff/milestones/" + milestone + "/deadline", "PATCH", {
    dueAt: "2030-02-04T09:00:00-05:00", expectedRevision: 1, reason: "Agreed date",
  }, "owner")).status, 200);
  const tasks = "/staff/projects/" + first.project + "/tasks";
  assert.equal((await request(tasks, "POST", { title: "Client task", clientVisible: true, milestoneId: milestone })).status, 403);
  const task = await request(tasks, "POST", { title: "Client task", clientVisible: true, milestoneId: milestone }, "owner");
  assert.equal(task.status, 200);
  assert.equal((await request(tasks, "POST", { title: "Internal task", clientVisible: false }, "owner")).status, 200);
  assert.equal((await request("/staff/milestones/" + milestone + "/complete", "POST", { expectedRevision: 2 }, "owner")).status, 409);
  const status = "/staff/tasks/" + task.data.id + "/status";
  assert.equal((await request(status, "PATCH", { state: "completed", expectedRevision: 1 }, "owner")).status, 200);
  assert.equal((await request(status, "PATCH", { state: "pending", expectedRevision: 1 }, "owner")).status, 409);
  assert.equal((await request("/staff/milestones/" + milestone + "/complete", "POST", { expectedRevision: 2 }, "owner")).status, 200);
  const update = "/staff/projects/" + first.project + "/updates";
  assert.equal((await request(update,"POST",{ body: "Private studio note", visibility: "internal", publish: true },"owner")).status,200);
  assert.equal((await request(update,"POST",{ body: "Client-visible progress update", visibility: "client", publish: true },"owner")).status,200);
  const final = (await request(detail)).data;
  assert.equal(final.progressPercent,100);
  assert.equal(final.milestones[0].dueAt,"2030-02-04T14:00:00.000Z");
  assert.equal(final.tasks.length,1);
  assert.equal(final.tasks[0].title,"Client task");
  assert(final.timeline.some((event: { value: string }) => event.value === "Client-visible progress update"));
  assert.doesNotMatch(JSON.stringify(final), /Private studio note|Internal task|Internal scheduling reason|Internal transition reason/);
});
