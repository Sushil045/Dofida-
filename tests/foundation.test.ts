import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConfig,
  redact,
  minorAmount,
} from "../apps/api/src/platform/config.js";
import { implementedRegistry } from "../apps/api/src/app.js";
import { Database } from "../apps/api/src/platform/database.js";
import { createApplication } from "../apps/api/src/platform/http.js";
import { ClamScanner } from "../apps/worker/src/media.js";

const testEnv = {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://unused@127.0.0.1:1/foundation_test",
  TOKEN_SECRET: "00".repeat(32),
  ENVELOPE_KEY: "00".repeat(32),
};

test("F10 scanner requests rejection of encrypted or incompletely scanned files", async () => {
  const config = parseConfig({ ...testEnv, SCAN_COMMAND: "synthetic-clamscan" });
  let commandArgs: string[] = [];
  let commandTimeout: number | undefined;
  const scanner = new ClamScanner(config, async (_command: string, args: string[], options: { timeout?: number }) => {
    commandArgs = args;
    commandTimeout = options.timeout;
    throw Object.assign(new Error("synthetic scan-limit alert"), {
      code: 1, stdout: "fixture: Heuristics.Limits.Exceeded.MaxFileSize FOUND",
    });
  });
  await assert.rejects(scanner.scan("fixture"), { code: "SCAN_UNVERIFIABLE" });
  assert.ok(commandArgs.includes("--alert-exceeds-max=yes"));
  assert.ok(commandArgs.includes("--alert-encrypted=yes"));
  assert.ok(commandArgs.includes("--max-filesize=100M"));
  assert.equal(commandTimeout, 60_000);
});

test("runtime pools have separate ceilings and reject invalid or migration credentials", () => {
  assert.equal(parseConfig(testEnv).databasePoolMax, 8);
  assert.equal(parseConfig(testEnv, "worker").databasePoolMax, 4);
  assert.equal(parseConfig({ ...testEnv, WORKER_DATABASE_POOL_MAX: "2" }, "worker").databasePoolMax, 2);
  assert.throws(() => parseConfig({ ...testEnv, API_DATABASE_POOL_MAX: "9" }), /pool size/);
  assert.throws(() => parseConfig({ ...testEnv, WORKER_DATABASE_POOL_MAX: "0" }, "worker"), /pool size/);
  assert.throws(
    () => parseConfig({ ...testEnv, DOFIDA_MIGRATION_DATABASE_URL: testEnv.DATABASE_URL }),
    /must be separate/,
  );
  assert.throws(() => parseConfig({ ...testEnv, DATABASE_URL: "invalid-value" }), {
    message: "Invalid DATABASE_URL",
  });
});

test("OpenAPI is generated from route DTOs and production omits protected operations", async () => {
  const config = parseConfig(testEnv);
  const db = new Database(config.databaseUrl, config.databasePoolMax);
  try {
    const registry = implementedRegistry(config, db);
    const doc = registry.document(false);
    const publicDoc = registry.document(true);
    assert.equal(doc.openapi, "3.1.0");
    assert.equal(Object.values(doc.paths).flatMap(Object.values).length, registry.routes.length);
    const upload = doc.paths["/projects/{id}/uploads"].post;
    assert.deepEqual(upload.security, [{ session: [] }]);
    assert.equal(upload.parameters[0].schema.format, "uuid");
    const request = upload.requestBody.content["application/json"].schema;
    assert.ok(request.required.includes("checksum"));
    assert.equal(request.additionalProperties, false);
    assert.deepEqual(doc.paths["/uploads/{id}/body"].put.security, [{ uploadCapability: [] }]);
    assert.equal(doc.paths["/uploads/{id}/body"].put.requestBody.content["application/octet-stream"].schema.format, "binary");
    assert.deepEqual(doc.paths["/webhooks/payments/razorpay"].post.security, [{ razorpaySignature: [] }]);
    assert.deepEqual(doc.paths["/organizations"].post.security, [{ session: [] }]);
    assert.ok(!publicDoc.paths["/organizations"]);
    assert.ok(!publicDoc.paths["/projects/{id}/uploads"]);
    assert.ok(publicDoc.paths["/health/live"]);
  } finally {
    await db.close();
  }
});

test("production rejects missing database credentials before accepting traffic", () => {
  assert.throws(() => parseConfig({ NODE_ENV: "production" }), /DATABASE_URL/);
});
test("F27 liveness stays up while readiness fails closed when PostgreSQL is unavailable", async () => {
  const config = parseConfig(testEnv);
  const db = new Database(config.databaseUrl, config.databasePoolMax);
  const app = await createApplication(implementedRegistry(config,db));
  try {
    await app.listen(0,"127.0.0.1");
    const base=(await app.getUrl())+"/api/v1/health/";
    assert.equal((await fetch(base+"live")).status,200);
    const ready=await fetch(base+"ready");
    assert.equal(ready.status,503);
    const reply=await ready.json();
    assert.equal(reply.error.code,"DATABASE_NOT_READY");
    assert.doesNotMatch(JSON.stringify(reply),/127\.0\.0\.1|ECONNREFUSED/);
  } finally {
    await app.close();
    await db.close();
  }
});
test("production rejects insecure development adapters and weak secrets", () => {
  assert.throws(
    () =>
      parseConfig({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://x:y@localhost/x",
        TOKEN_SECRET: "short",
      }),
    /TOKEN_SECRET/,
  );
});
test("logs recursively remove authentication and customer capability material", () => {
  const output = JSON.stringify(
    redact({
      requestId: "safe",
      headers: { cookie: "secret", authorization: "bearer" },
      code: "private",
      signedUrl: "https://secret",
      nested: { otp: "123456" },
      error: "normal",
    }),
  );
  assert.ok(!output.includes("secret"));
  assert.ok(!output.includes("123456"));
  assert.ok(output.includes("safe"));
});
test("minor-unit amounts stay exact and reject fractional, negative or unsafe values", () => {
  assert.equal(minorAmount("9007199254740993"), 9007199254740993n);
  for (const value of ["-1", "1.5", "NaN", "01", 9007199254740992])
    assert.throws(() => minorAmount(value));
});

test("F22-03 a misbehaving model cannot add ungrounded fields, private data or unverified claims", async () => {
  const { groundDraft } = await import("../apps/api/src/modules/brief-drafts.js");
  const input = { consent: true, goal: "Launch our 250 ml lavender body wash on Amazon", style: "Soft and calm",
    deliverables: ["listing_images" as const] };
  // Simulated model output: invents an audience, adds a deliverable, leaks contact data and adds claims.
  const hallucinated = {
    goal: "Launch the #1 clinically proven 250 ml body wash, 99% natural. Email buyer@example.test or see https://evil.test",
    audience: "Women 25-34 in Mumbai",
    style: "Soft and calm, award-winning look",
    deliverables: ["listing_images", "product_video"],
  };
  const { draft, unverifiedClaims } = groundDraft(input, hallucinated);
  assert.equal(draft.audience, null, "audience was not supplied, so it must not be invented");
  assert.deepEqual(draft.deliverables, ["listing_images"], "only deliverables the client chose");
  assert.ok(draft.goal?.includes("250"), "a number the client supplied is kept");
  for (const leaked of ["buyer@example.test", "evil.test", "#1", "clinically", "99%", "award-winning"]) {
    assert.ok(!JSON.stringify(draft).includes(leaked), leaked + " must not reach the client draft");
  }
  assert.ok(unverifiedClaims.some((claim) => /clinically/i.test(claim)));
  assert.ok(unverifiedClaims.some((claim) => claim.startsWith("99")));
  const oversized = groundDraft(input, { goal: "x".repeat(5000) });
  assert.ok((oversized.draft.goal ?? "").length <= 400, "model output is size-capped");
});
