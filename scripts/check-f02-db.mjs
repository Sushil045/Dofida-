import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { Database } from "../apps/api/src/platform/database.ts";
import { buildApp } from "../apps/api/src/app.ts";
import { parseConfig } from "../apps/api/src/platform/config.ts";
import { migrate } from "../packages/database/migrate.ts";

// Always provision a disposable cluster. Inherited application URLs are ignored.
const listener = createServer();
await new Promise((resolve, reject) => listener.once("error", reject).listen(0, "127.0.0.1", resolve));
const { port } = listener.address();
await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
await mkdir(".local", { recursive: true });
const directory = await mkdtemp(join(process.cwd(), ".local", "f02-pg-"));
const password = randomBytes(24).toString("hex");
const cluster = new EmbeddedPostgres({
  databaseDir: directory, user: "postgres", password, port, persistent: false,
  autoRehydrateSymlinks: true, onLog: () => {}, onError: () => {},
});
const url = (role, schema = false) =>
  `postgresql://${role}:${password}@127.0.0.1:${port}/postgres${schema ? "?schema=dofida" : ""}`;
const sqlState = code => error => error.code === code;
const admin = new pg.Client({ connectionString: url("postgres"), connectionTimeoutMillis: 5000 });
let started = false;
try {
  await cluster.initialise();
  await cluster.start();
  started = true;
  await admin.connect();
  console.log("Disposable PostgreSQL is ready.");
  await admin.query(`
    CREATE ROLE fixture_provider NOLOGIN;
    CREATE SCHEMA auth AUTHORIZATION fixture_provider;
    CREATE SCHEMA storage AUTHORIZATION fixture_provider;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY);
    ALTER TABLE auth.users OWNER TO fixture_provider;
    ALTER TABLE storage.objects OWNER TO fixture_provider;
  `);
  for (const role of ["studio_api", "studio_worker"]) {
    await admin.query(`CREATE ROLE ${role} LOGIN PASSWORD '${password}' NOBYPASSRLS`);
  }
  await migrate(url("postgres"));
  await admin.query("INSERT INTO studio.audit_events(action) VALUES ('f02.synthetic')");
  await admin.query("INSERT INTO studio.payment_events(provider,event_id,payload) VALUES ('fixture','legacy-event','{}')");
  const prior = (await admin.query("SELECT * FROM studio.audit_events")).rows;
  const priorPayments = (await admin.query("SELECT * FROM studio.payment_events")).rows;
  const history = (await admin.query("SELECT name FROM public.studio_migrations ORDER BY name")).rows;
  assert.equal(history.length, 10);
  await admin.query(await readFile("prisma/bootstrap.sql", "utf8"));
  await admin.query(await readFile("prisma/bootstrap.sql", "utf8"));
  for (const role of ["dofida_migrator", "dofida_api", "dofida_worker"]) {
    await admin.query(`ALTER ROLE ${role} LOGIN PASSWORD '${password}'`);
  }
  for (let run = 0; run < 2; run++) {
    const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
      encoding: "utf8",
      timeout: 30000,
      env: { ...process.env, DOFIDA_MIGRATION_DATABASE_URL: url("dofida_migrator", true) },
    });
    assert.equal(result.status, 0, (result.stderr || result.error?.message || "Prisma deploy failed").replaceAll(password, "[redacted]"));
  }
  assert.deepEqual((await admin.query("SELECT * FROM studio.audit_events")).rows, prior);
  assert.deepEqual((await admin.query("SELECT * FROM studio.payment_events")).rows, priorPayments);
  assert.deepEqual((await admin.query("SELECT name FROM public.studio_migrations ORDER BY name")).rows, history);
  const providerOwnership = await admin.query(`
    SELECT n.nspname, pg_get_userbyid(n.nspowner) AS schema_owner,
           pg_get_userbyid(c.relowner) AS table_owner
    FROM pg_namespace n JOIN pg_class c ON c.relnamespace = n.oid
    WHERE (n.nspname, c.relname) IN (('auth', 'users'), ('storage', 'objects'))
    ORDER BY n.nspname
  `);
  assert.deepEqual(providerOwnership.rows, ["auth", "storage"].map(nspname => ({
    nspname, schema_owner: "fixture_provider", table_owner: "fixture_provider",
  })));
  const { rows: tables } = await admin.query(`
    SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='dofida' AND c.relkind='r' AND c.relname <> '_prisma_migrations'
  `);
  assert.ok(tables.length >= 47);
  assert.ok(tables.every(table => table.relrowsecurity && table.relforcerowsecurity));
  assert.equal((await admin.query("SELECT count(*)::int AS count FROM dofida._prisma_migrations WHERE finished_at IS NOT NULL")).rows[0].count, 2);
  const auth = randomUUID(), profile = randomUUID();
  await assert.rejects(admin.query(
    'INSERT INTO dofida."Profile"(id,"authUserId","displayName","updatedAt") VALUES ($1,$2,\'Fixture\',now())',
    [profile, auth],
  ), sqlState("23503"));
  await admin.query("INSERT INTO auth.users VALUES ($1)", [auth]);
  await admin.query('INSERT INTO dofida."Profile"(id,"authUserId","displayName","updatedAt") VALUES ($1,$2,\'Fixture\',now())', [profile, auth]);
  await admin.query("DELETE FROM auth.users WHERE id=$1", [auth]);
  assert.equal((await admin.query('SELECT "authUserId" FROM dofida."Profile" WHERE id=$1', [profile])).rows[0].authUserId, null);
  const first = randomUUID(), second = randomUUID(), brand = randomUUID(), project = randomUUID(), quote = randomUUID();
  await admin.query('INSERT INTO dofida."Organization"(id,"legalName","billingCountry","defaultCurrency","updatedAt") VALUES ($1,\'One\',\'IN\',\'INR\',now()),($2,\'Two\',\'IN\',\'INR\',now())', [first, second]);
  await admin.query('INSERT INTO dofida."Brand"(id,"organizationId",name,"updatedAt") VALUES ($1,$2,\'Test\',now())', [brand, first]);
  const createProject = tenant => admin.query(
    'INSERT INTO dofida."Project"(id,"organizationId","brandId",reference,title,"updatedAt") VALUES ($1,$2,$3,\'TEST\',\'Fixture\',now())',
    [project, tenant, brand],
  );
  await assert.rejects(createProject(second), sqlState("23503"));
  await createProject(first);
  const createQuote = deposit => admin.query(
    'INSERT INTO dofida."QuoteVersion"(id,"organizationId","projectId",revision,currency,"totalMinor","depositMinor","taxMinor",terms,"termsHash","expiresAt","updatedAt") VALUES ($1,$2,$3,1,\'INR\',100,$4,0,\'{}\',repeat(\'a\',64),now(),now())',
    [quote, first, project, deposit],
  );
  await assert.rejects(createQuote(101), sqlState("23514"));
  await createQuote(50);
  await admin.query('UPDATE dofida."QuoteVersion" SET status=\'ACCEPTED\',"acceptedAt"=now(),"acceptedById"=$1 WHERE id=$2', [profile, quote]);
  const otherProject = randomUUID();
  await admin.query('INSERT INTO dofida."Project"(id,"organizationId","brandId",reference,title,"updatedAt") VALUES ($1,$2,$3,\'OTHER\',\'Fixture\',now())', [otherProject, first, brand]);
  await assert.rejects(admin.query('UPDATE dofida."Project" SET "acceptedQuoteId"=$1 WHERE id=$2', [quote, otherProject]), sqlState("23503"));
  await admin.query('UPDATE dofida."Project" SET "acceptedQuoteId"=$1 WHERE id=$2', [quote, project]);
  const invoice = randomUUID();
  const createInvoice = currency => admin.query(
    'INSERT INTO dofida."Invoice"(id,"organizationId","projectId","quoteId",type,currency,"dueMinor","billingSnapshot","updatedAt") VALUES ($1,$2,$3,$4,\'DEPOSIT\',$5,50,\'{}\',now())',
    [invoice, first, project, quote, currency],
  );
  await assert.rejects(createInvoice("USD"), sqlState("23503"));
  await createInvoice("INR");
  await admin.query('INSERT INTO dofida."AuditEvent"(id,"organizationId",action,"targetType","traceId",metadata,"updatedAt") VALUES ($1,$2,\'test\',\'project\',\'trace\',\'{}\',now())', [randomUUID(), first]);
  await assert.rejects(admin.query('DELETE FROM dofida."AuditEvent"'), sqlState("23514"));
  const auditCount = await admin.query('SELECT count(*)::int AS count FROM dofida."AuditEvent"');
  assert.equal(auditCount.rows[0].count, 1);
  for (const role of ["dofida_api", "dofida_worker"]) {
    const runtime = new pg.Client({ connectionString: url(role), connectionTimeoutMillis: 5000 });
    await runtime.connect();
    try {
      await assert.rejects(runtime.query('SELECT * FROM dofida."Project"'), sqlState("42501"));
      await assert.rejects(runtime.query('ALTER TABLE dofida."Project" DISABLE ROW LEVEL SECURITY'), sqlState("42501"));
      await assert.rejects(runtime.query("SET ROLE dofida_migrator"), sqlState("42501"));
      await assert.rejects(runtime.query("SELECT * FROM auth.users"), sqlState("42501"));
    } finally {
      await runtime.end();
    }
  }
  // Simulate a future domain grant without a policy. Forced RLS still
  // filters the populated table, even after the role can SELECT it.
  await admin.query('GRANT USAGE ON SCHEMA dofida TO dofida_api; GRANT SELECT ON dofida."Project" TO dofida_api');
  const defaultDeny = new pg.Client({ connectionString: url("dofida_api"), connectionTimeoutMillis: 5000 });
  await defaultDeny.connect();
  try {
    assert.equal((await defaultDeny.query('SELECT * FROM dofida."Project"')).rowCount, 0);
  } finally {
    await defaultDeny.end();
    await admin.query('REVOKE SELECT ON dofida."Project" FROM dofida_api; REVOKE USAGE ON SCHEMA dofida FROM dofida_api');
  }
  const api = new Database(url("studio_api"));
  const worker = new Database(url("studio_worker"));
  const elevated = new Database(url("postgres"));
  try {
    await api.requireRuntimeRole("studio_api");
    await worker.requireRuntimeRole("studio_worker");
    await assert.rejects(api.requireRuntimeRole("studio_worker"), /restricted studio_worker role/);
    await assert.rejects(elevated.requireRuntimeRole("studio_api"), /restricted studio_api role/);
  } finally {
    await Promise.all([api.close(), worker.close(), elevated.close()]);
  }
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url("dofida_api"), max: 1 }),
  });
  try {
    assert.equal((await prisma.$queryRaw`SELECT 1 AS value`)[0].value, 1);
    await assert.rejects(prisma.project.findMany());
  } finally {
    await prisma.$disconnect();
  }
  const application = await buildApp(parseConfig({
    NODE_ENV: "test",
    DATABASE_URL: url("studio_api"),
    TOKEN_SECRET: randomBytes(32).toString("hex"),
    ENVELOPE_KEY: randomBytes(32).toString("hex"),
  }));
  try {
    await application.app.listen(0, "127.0.0.1");
    const origin = await application.app.getUrl();
    const document = await fetch(origin + "/api/v1/openapi.json", { signal: AbortSignal.timeout(5000) });
    assert.equal(document.status, 200);
    const body = await document.json();
    assert.equal(body.openapi, "3.1.0");
    assert.ok(body.paths["/me"]);
    assert.equal((await fetch(origin + "/api/v1/health/ready", { signal: AbortSignal.timeout(5000) })).status, 200);
    assert.equal((await fetch(origin + "/api/v1/me", { signal: AbortSignal.timeout(5000) })).status, 401);
  } finally {
    await application.app.close();
    await application.db.close();
  }
  console.log(`F02: ${tables.length} target tables, repeatable Prisma deployment, preserved legacy history, tenant and financial integrity, restricted roles and Prisma adapter verified.`);
} finally {
  await admin.end();
  if (started) await cluster.stop();
}
