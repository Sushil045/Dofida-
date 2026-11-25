import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { migrate } from "../packages/database/migrate.ts";

const hex = () => randomBytes(32).toString("hex");
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const tempRoot = resolve(tmpdir());
const root = await mkdtemp(join(tempRoot, "dofida-recovery-"));
const sourcePath = join(root, "source-db");
const backupPath = join(root, "database-backup");
const restorePath = join(root, "restored-db");
const recoveryFiles = join(root, "object-backup");
const primaryFiles = join(root, "primary-files");
const adminPassword = hex();
const workerPassword = hex();
const databaseName = "dofida_recovery_drill";

async function port() {
  const server = createServer();
  await new Promise((done, fail) => server.once("error", fail).listen(0, "127.0.0.1", done));
  const { port } = server.address();
  await new Promise((done, fail) => server.close(error => error ? fail(error) : done()));
  return port;
}
function cluster(databaseDir, childPort) {
  return new EmbeddedPostgres({
    databaseDir, port: childPort, user: "postgres", password: adminPassword, persistent: true,
    onLog: () => {}, onError: () => {},
  });
}
function url(port, user = "postgres", password = adminPassword) {
  return `postgresql://${user}:${password}@127.0.0.1:${port}/${databaseName}`;
}
async function withDb(port, work) {
  const sql = new pg.Client({ connectionString: url(port) });
  await sql.connect();
  try { return await work(sql); } finally { await sql.end(); }
}

const sourcePort = await port();
let restorePort = await port();
while (restorePort === sourcePort) restorePort = await port();
const source = cluster(sourcePath, sourcePort);
const restored = cluster(restorePath, restorePort);
let sourceRunning = false;
let restoredRunning = false;
let worker;
let workerExit;
try {
  await source.initialise();
  await source.start();
  sourceRunning = true;
  await source.createDatabase(databaseName);
  await withDb(sourcePort, async sql => {
    await sql.query("CREATE ROLE studio_api NOLOGIN");
    // Generated hexadecimal only. The credential never enters the evidence.
    await sql.query(`CREATE ROLE studio_worker LOGIN PASSWORD '${workerPassword}'`);
  });
  await migrate(url(sourcePort));

  await mkdir(primaryFiles);
  await mkdir(recoveryFiles);
  const object = join(primaryFiles, "fixture.bin");
  const independentObject = join(recoveryFiles, "fixture.bin");
  const bytes = Buffer.from("Dofida synthetic recovery fixture\n");
  const checksum = sha256(bytes);
  await writeFile(object, bytes, { flag: "wx" });
  await cp(object, independentObject, { errorOnExist: true, force: false });
  assert.equal(sha256(await readFile(independentObject)), checksum);
  await withDb(sourcePort, async sql => {
    await sql.query(
      "INSERT INTO studio.outbox(type,dedupe_key,payload) VALUES('payment.reconcile','drill-held-reconciliation',$1)",
      [JSON.stringify({ fixture: true, checksum })],
    );
  });
  const snapshotAt = performance.now();
  await source.stop();
  sourceRunning = false;
  await cp(sourcePath, backupPath, { recursive: true, errorOnExist: true, force: false });

  await source.start();
  sourceRunning = true;
  await withDb(sourcePort, sql => sql.query(
    "INSERT INTO studio.outbox(type,dedupe_key,payload) VALUES('fixture','after-snapshot','{}')",
  ));
  await source.stop();
  sourceRunning = false;

  const incidentAt = performance.now();
  await cp(backupPath, restorePath, { recursive: true, errorOnExist: true, force: false });
  await restored.start();
  restoredRunning = true;
  const recoveredObject = join(root, "recovered.bin");
  await cp(independentObject, recoveredObject, { errorOnExist: true, force: false });
  await withDb(restorePort, async sql => {
    const { rows: [record] } = await sql.query(
      "SELECT payload,status,attempts FROM studio.outbox WHERE dedupe_key='drill-held-reconciliation'",
    );
    assert.equal(record.payload.checksum, sha256(await readFile(recoveredObject)));
    assert.equal(record.status, "pending");
    assert.equal((await sql.query("SELECT 1 FROM studio.outbox WHERE dedupe_key='after-snapshot'")).rowCount, 0);
  });
  const dataRecoveryMs = Math.round(performance.now() - incidentAt);

  const workerStartedAt = performance.now();
  worker = spawn(process.execPath, ["--import","tsx","apps/worker/src/main.ts"], {
    stdio: "ignore", windowsHide: true,
    env: {
      ...process.env, NODE_ENV: "test", WORKER_DATABASE_URL: url(restorePort, "studio_worker", workerPassword),
      DATABASE_URL: "", MIGRATION_DATABASE_URL: "", DOFIDA_MIGRATION_DATABASE_URL: "",
      TOKEN_SECRET: hex(), ENVELOPE_KEY: hex(), DOFIDA_WORKER_RECOVERY_HOLD: "1",
      RAZORPAY_KEY_ID: "", RAZORPAY_KEY_SECRET: "", CASHFREE_SANDBOX_CLIENT_ID: "", CASHFREE_SANDBOX_SECRET: "",
      STORAGE_MODE: "local", MAIL_TRANSPORT: "local",
    },
  });
  workerExit = new Promise((done, fail) => { worker.once("exit", done); worker.once("error", fail); });
  await withDb(restorePort, async sql => {
    let lanes = 0;
    for (let i = 0; i < 50 && lanes !== 3; i++) {
      assert.equal(worker.exitCode, null,"Recovery worker exited before registering");
      lanes = (await sql.query("SELECT 1 FROM studio.worker_heartbeats WHERE status='recovery_hold'")).rowCount;
      if (lanes !== 3) await delay(200);
    }
    assert.equal(lanes, 3);
    await delay(1250);
    const { rows: [job] } = await sql.query(
      "SELECT status,attempts FROM studio.outbox WHERE dedupe_key='drill-held-reconciliation'",
    );
    assert.deepEqual(job, { status: "pending", attempts: 0 });
  });
  console.log(JSON.stringify({
    mode: "synthetic local cold-copy drill", snapshotGapMs: Math.round(incidentAt - snapshotAt),
    dataRecoveryMs, recoveryWorkerCheckMs: Math.round(performance.now() - workerStartedAt),
    restoredObjectChecksumMatched: true, postSnapshotMarkerExcluded: true, heldReconciliationAttempts: 0,
  }));
} finally {
  if (worker && worker.exitCode === null) worker.kill();
  await workerExit?.catch(() => {});
  if (restoredRunning) await restored.stop();
  if (sourceRunning) await source.stop();
  assert.equal(dirname(resolve(root)), tempRoot);
  assert.ok(basename(root).startsWith("dofida-recovery-"));
  await rm(root, { recursive: true, force: true, maxRetries: 3 });
}
