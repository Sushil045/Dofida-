import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { buildApp } from "../apps/api/src/app.js";
import { parseConfig } from "../apps/api/src/platform/config.js";
import { digest, token, unseal } from "../apps/api/src/platform/crypto.js";
import { Database, type Actor } from "../apps/api/src/platform/database.js";
import { migrate } from "../packages/database/migrate.js";

const hex = () => randomBytes(32).toString("hex");

async function freePort() {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject).listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  assert(address && typeof address === "object");
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  return address.port;
}

test(
  "F11 review workflow under restricted PostgreSQL role",
  { timeout: 90_000 },
  async (t) => {
    const port = await freePort();
    const password = hex(),
      apiPassword = hex();
    const cluster = new EmbeddedPostgres({
      databaseDir: await mkdtemp(join(tmpdir(), "dofida-f08-")),
      port,
      user: "postgres",
      password,
      persistent: false,
      onLog: () => {},
      onError: () => {},
    });
    await cluster.initialise();
    await cluster.start();
    let admin: pg.Client | undefined;
    let runtime: Awaited<ReturnType<typeof buildApp>> | undefined;
    let database: Database | undefined;
    t.after(async () => {
      try {
        if (runtime) {
          await runtime.app.close();
          await runtime.db.close();
        }
        await database?.close();
        await admin?.end();
      } finally {
        await cluster.stop();
      }
    });
    await cluster.createDatabase("studio_test");
    const base = `@127.0.0.1:${port}/studio_test`;
    const adminUrl = "postgresql://postgres:" + password + base;
    const sql = (admin = new pg.Client({ connectionString: adminUrl }));
    await sql.connect();
    await sql.query(`CREATE ROLE studio_api LOGIN NOBYPASSRLS PASSWORD '${apiPassword}';
    CREATE ROLE studio_worker NOLOGIN; CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
    CREATE ROLE service_role NOLOGIN BYPASSRLS; CREATE ROLE authenticator NOLOGIN;
    CREATE SCHEMA dofida; CREATE TABLE dofida.fixture_private(id integer);
    GRANT USAGE ON SCHEMA dofida TO anon,authenticated,service_role,authenticator;
    GRANT SELECT ON dofida.fixture_private TO anon,authenticated,service_role,authenticator;`);
    await migrate(adminUrl);
    const url = "postgresql://studio_api:" + apiPassword + base;
    const config = parseConfig({
      NODE_ENV: "test",
      DATABASE_URL: url,
      TOKEN_SECRET: hex(),
      ENVELOPE_KEY: hex(),
    });
    const db = (database = new Database(url, 1));
    await db.requireRuntimeRole("studio_api");
    const { app } = (runtime = await buildApp(config));
    await app.listen(0, "127.0.0.1");
    const api = (await app.getUrl()) + "/api/v1";

    async function identity(role: Actor["role"], mfa = false) {
      const id = randomUUID(),
        sessionId = randomUUID(),
        access = token(),
        csrf = token(),
        email = id + "@example.test";
      const authenticatedAt = new Date();
      const csrfDigest = digest(config.secret, csrf);
      await sql.query(
        "INSERT INTO studio.users(id,email,role) VALUES($1,$2,$3)",
        [id, email, role],
      );
      await sql.query(
        `INSERT INTO studio.sessions(id,user_id,token_digest,csrf_digest,mfa,expires_at)
      VALUES($1,$2,$3,$4,$5,now()+interval '1 hour')`,
        [sessionId, id, digest(config.secret, access), csrfDigest, mfa],
      );
      return {
        actor: {
          id,
          role,
          mfa,
          sessionId,
          authenticatedAt,
          csrfDigest,
        } satisfies Actor,
        access,
        csrf,
        email,
      };
    }
    const buyer = await identity("customer"),
      other = await identity("customer", true),
      collaborator = await identity("customer");
    const billing = await identity("customer");
    const bootstrapSubject = randomUUID();
    const candidate = await identity("customer", true);
    await sql.query("UPDATE studio.users SET supabase_subject=$1 WHERE id=$2", [
      bootstrapSubject,
      candidate.actor.id,
    ]);
    assert.equal(
      (
        await sql.query("SELECT studio.bootstrap_initial_owner($1) AS id", [
          bootstrapSubject,
        ])
      ).rows[0].id,
      null,
    );
    await sql.query(
      "INSERT INTO studio.auth_totp_history(subject) VALUES($1)",
      [bootstrapSubject],
    );
    await assert.rejects(
      db.pool.query("SELECT studio.bootstrap_initial_owner($1)", [
        bootstrapSubject,
      ]),
      { code: "42501" },
    );
    assert.equal(
      (
        await sql.query("SELECT studio.bootstrap_initial_owner($1) AS id", [
          bootstrapSubject,
        ])
      ).rows[0].id,
      candidate.actor.id,
    );
    assert.equal(
      (
        await sql.query("SELECT studio.bootstrap_initial_owner($1) AS id", [
          bootstrapSubject,
        ])
      ).rows[0].id,
      null,
    );
    assert(
      (
        await sql.query("SELECT revoked_at FROM studio.sessions WHERE id=$1", [
          candidate.actor.sessionId,
        ])
      ).rows[0].revoked_at,
    );
    const adminUser = await identity("owner", true),
      manager = await identity("manager", true);
    const lowAdmin = await identity("owner"),
      creative = await identity("creative", true);
    const support = await identity("support", true);
    const first = randomUUID(),
      second = randomUUID();
    await sql.query(
      "INSERT INTO studio.clients(id,name) VALUES($1,'Alpha'),($2,'Beta')",
      [first, second],
    );
    await sql.query(
      `INSERT INTO studio.client_members(client_id,user_id,role) VALUES
    ($1,$2,'buyer'),($1,$3,'editor'),($1,$4,'billing'),($5,$6,'buyer')`,
      [
        first,
        buyer.actor.id,
        collaborator.actor.id,
        billing.actor.id,
        second,
        other.actor.id,
      ],
    );
    async function project(organization: string, owner: string, title: string) {
      const quote = (
        await sql.query(
          "INSERT INTO studio.quotes(client_id,kind) VALUES($1,'initial') RETURNING id",
          [organization],
        )
      ).rows[0].id;
      const revision = (
        await sql.query(
          `INSERT INTO studio.quote_revisions(quote_id,number,scope,currency,expires_at)
      VALUES($1,1,'{}','INR',now()+interval '1 day') RETURNING id`,
          [quote],
        )
      ).rows[0].id;
      const order = (
        await sql.query(
          `INSERT INTO studio.orders(client_id,buyer_id,quote_revision_id,currency,
      subtotal_minor,tax_minor,total_minor,policy) VALUES($1,$2,$3,'INR',0,0,0,'{}') RETURNING id`,
          [organization, owner, revision],
        )
      ).rows[0].id;
      const item = (
        await sql.query(
          `INSERT INTO studio.order_items(order_id,purpose,quantity,scope,amount_minor)
      VALUES($1,'initial',1,'{}',0) RETURNING id`,
          [order],
        )
      ).rows[0].id;
      const pid = (
        await sql.query(
          "INSERT INTO studio.projects(client_id,order_item_id,title) VALUES($1,$2,$3) RETURNING id",
          [organization, item, title],
        )
      ).rows[0].id;
      const asset = (
        await sql.query(
          `INSERT INTO studio.assets(project_id,owner_id,kind,state,object_key,clean_key,size_bytes,mime,original_name)
      VALUES($1,$2,'image','clean',$3,$4,1,'image/png','fixture.png') RETURNING id`,
          [pid, owner, "quarantine/" + pid, "clean/" + pid],
        )
      ).rows[0].id;
      return { pid, asset, order, revision };
    }
    const alpha = await project(first, buyer.actor.id, "Alpha project");
    const beta = await project(second, other.actor.id, "Beta project");
    const alphaHidden = await project(
      first,
      other.actor.id,
      "Unassigned alpha project",
    );
    await sql.query(
      "INSERT INTO studio.project_members(project_id,user_id,role) VALUES($1,$2,'editor'),($1,$3,'creative')",
      [alpha.pid, collaborator.actor.id, creative.actor.id],
    );
    type Identity = Awaited<ReturnType<typeof identity>>;
    async function call(
      who: Identity,
      path: string,
      method = "GET",
      body?: object,
      key?: string,
    ) {
      return fetch(api + path, {
        method,
        headers: {
          cookie: "studio=" + who.access,
          "x-csrf-token": who.csrf,
          ...(body && { "content-type": "application/json" }),
          ...(key && { "idempotency-key": key }),
        },
        body: body && JSON.stringify(body),
      });
    }
    const data = async (response: Response) => {
      assert.equal(response.status, 200);
      return (await response.json()).data;
    };

    await sql.query(
      "INSERT INTO studio.staff_client_members(client_id,user_id) VALUES($1,$2)",
      [first, manager.actor.id],
    );
    const deliverable = (
      await sql.query(
        "INSERT INTO studio.deliverables(project_id,title,kind,position) VALUES($1,'Hero image','image',0) RETURNING id",
        [alpha.pid],
      )
    ).rows[0].id;
    const v1 = (
      await sql.query(
        "INSERT INTO studio.versions(project_id,deliverable_id,number,published_at) VALUES($1,$2,1,now()) RETURNING id",
        [alpha.pid, deliverable],
      )
    ).rows[0].id;
    await sql.query(
      "INSERT INTO studio.version_assets(project_id,version_id,asset_id,role) VALUES($1,$2,$3,'preview')",
      [alpha.pid, v1, alpha.asset],
    );
    await sql.query(
      "INSERT INTO studio.revision_entitlements(project_id,included) VALUES($1,1)",
      [alpha.pid],
    );
    async function keyed(who: Identity, body: object, key: string) {
      return fetch(api + "/projects/" + alpha.pid + "/revision-requests", {
        method: "POST",
        headers: {
          cookie: "studio=" + who.access,
          "x-csrf-token": who.csrf,
          "content-type": "application/json",
          "idempotency-key": key,
        },
        body: JSON.stringify(body),
      });
    }
    await t.test(
      "PDF anchors, client threads, replies, resolution and version comparison",
      async () => {
        // Page anchors must not be accepted against an image-only version.
        assert.equal(
          (
            await call(
              buyer,
              "/deliverable-versions/" + v1 + "/threads",
              "POST",
              { body: "wrong anchor", anchor: { kind: "pdf", page: 1 } },
            )
          ).status,
          422,
        );
        const pdf = (
          await sql.query(
            "INSERT INTO studio.assets(project_id,owner_id,kind,state,object_key,size_bytes,mime,original_name,metadata) VALUES($1,$2,'document','clean',$3,1,'application/pdf','synthetic.pdf','{\"pageCount\":3}') RETURNING id",
            [alpha.pid, buyer.actor.id, "pdf/" + randomUUID()],
          )
        ).rows[0].id;
        await sql.query(
          "INSERT INTO studio.version_assets(project_id,version_id,asset_id,role) VALUES($1,$2,$3,'source')",
          [alpha.pid, v1, pdf],
        );
        assert.equal(
          (
            await call(
              buyer,
              "/deliverable-versions/" + v1 + "/threads",
              "POST",
              { body: "outside page", anchor: { kind: "pdf", page: 4 } },
            )
          ).status,
          422,
        );
        const thread = await data(
          await call(
            buyer,
            "/deliverable-versions/" + v1 + "/threads",
            "POST",
            {
              body: "Check page two",
              anchor: { kind: "pdf", page: 2 },
              mentions: [collaborator.actor.id],
            },
          ),
        );
        assert.equal(
          (
            await call(
              other,
              "/review-threads/" + thread.id + "/comments",
              "POST",
              { body: "outside tenant" },
            )
          ).status,
          404,
        );
        await data(
          await call(
            collaborator,
            "/review-threads/" + thread.id + "/comments",
            "POST",
            { body: "Please align the heading" },
          ),
        );
        const replies = await data(
          await call(buyer, "/review-threads/" + thread.id + "/comments"),
        );
        assert.equal(replies[0].body, "Please align the heading");
        await data(
          await call(
            buyer,
            "/review-threads/" + thread.id + "/resolve",
            "POST",
            {},
          ),
        );
        const threads = await data(
          await call(buyer, "/deliverable-versions/" + v1 + "/threads"),
        );
        assert.equal(threads.find((r: any) => r.id === thread.id).page, 2);
        assert.ok(threads.find((r: any) => r.id === thread.id).resolved_at);
        assert.equal(
          (
            await call(
              buyer,
              "/deliverable-versions/" + v1 + "/threads",
              "POST",
              {
                body: "invalid mention",
                anchor: { kind: "general" },
                mentions: [other.actor.id],
              },
            )
          ).status,
          422,
        );
        const v2 = (
          await sql.query(
            "INSERT INTO studio.versions(project_id,deliverable_id,number,published_at) VALUES($1,$2,2,now()) RETURNING id",
            [alpha.pid, deliverable],
          )
        ).rows[0].id;
        await sql.query(
          "INSERT INTO studio.version_assets(project_id,version_id,asset_id,role) VALUES($1,$2,$3,'preview')",
          [alpha.pid, v2, alpha.asset],
        );
        const comparison = await data(
          await call(
            buyer,
            "/deliverable-versions/" + v2 + "/comparison?withVersionId=" + v1,
          ),
        );
        assert.deepEqual(
          comparison.versions.map((v: any) => v.number),
          [2, 1],
        );
        await sql.query(
          "UPDATE studio.versions SET withdrawn_at=now() WHERE id=$1",
          [v2],
        );
      },
    );

    await t.test(
      "anchors pin a specific authorized file and ambiguous PDFs are refused",
      async () => {
        const secondPdf = (
          await sql.query(
            "INSERT INTO studio.assets(project_id,owner_id,kind,state,object_key,size_bytes,mime,original_name,metadata) VALUES($1,$2,'document','clean',$3,1,'application/pdf','second.pdf','{\"pageCount\":1}') RETURNING id",
            [alpha.pid, buyer.actor.id, "pdf/" + randomUUID()],
          )
        ).rows[0].id;
        await sql.query(
          "INSERT INTO studio.version_assets(project_id,version_id,asset_id,role) VALUES($1,$2,$3,'source')",
          [alpha.pid, v1, secondPdf],
        );
        assert.equal(
          (
            await call(
              buyer,
              "/deliverable-versions/" + v1 + "/threads",
              "POST",
              { body: "ambiguous", anchor: { kind: "pdf", page: 1 } },
            )
          ).status,
          422,
        );
        assert.equal(
          (
            await call(
              buyer,
              "/deliverable-versions/" + v1 + "/threads",
              "POST",
              {
                body: "wrong file page",
                anchor: { kind: "pdf", page: 2, assetId: secondPdf },
              },
            )
          ).status,
          422,
        );
        assert.equal(
          (
            await call(
              buyer,
              "/deliverable-versions/" + v1 + "/threads",
              "POST",
              {
                body: "foreign file",
                anchor: { kind: "image", x: 0.5, y: 0.5, assetId: beta.asset },
              },
            )
          ).status,
          422,
        );
        const pinned = await data(
          await call(
            buyer,
            "/deliverable-versions/" + v1 + "/threads",
            "POST",
            {
              body: "Pinned PDF",
              anchor: { kind: "pdf", page: 1, assetId: secondPdf },
            },
          ),
        );
        const all = await data(
          await call(buyer, "/deliverable-versions/" + v1 + "/threads"),
        );
        assert.equal(
          all.find((t: any) => t.id === pinned.id).asset_id,
          secondPdf,
        );
      },
    );
    await t.test(
      "staff notes stay private and do not create mail envelopes or shared jobs",
      async () => {
        assert.equal(
          (
            await call(
              buyer,
              "/deliverable-versions/" + v1 + "/threads",
              "POST",
              {
                body: "spoofed",
                anchor: { kind: "general" },
                visibility: "internal",
              },
            )
          ).status,
          403,
        );
        const notificationState = async () =>
          (await sql.query(
            `SELECT (SELECT count(*) FROM studio.outbox) AS jobs,
                    (SELECT count(*) FROM studio.secure_envelopes) AS envelopes`,
          )).rows[0];
        const before = await notificationState();
        const sentinel = randomUUID();
        const noteBody = "Private studio note " + sentinel;
        const replyBody = "Private studio reply " + sentinel;
        const note = await data(
          await call(
            manager,
            "/deliverable-versions/" + v1 + "/threads",
            "POST",
            {
              body: noteBody,
              anchor: { kind: "general" },
              visibility: "internal",
            },
          ),
        );
        const reply = await data(
          await call(
            manager,
            "/review-threads/" + note.id + "/comments",
            "POST",
            { body: replyBody },
          ),
        );
        assert.deepEqual(await notificationState(), before);
        const staffReplies = await data(
          await call(manager, "/review-threads/" + note.id + "/comments"),
        );
        assert.ok(staffReplies.some((comment: { id: string; body: string }) =>
          comment.id === reply.id && comment.body === replyBody));
        assert.equal(
          (await call(buyer, "/review-threads/" + note.id + "/comments"))
            .status,
          404,
        );
        assert.equal(
          (
            await call(
              buyer,
              "/review-threads/" + note.id + "/resolve",
              "POST",
              {},
            )
          ).status,
          404,
        );
        assert.equal(
          (
            await call(
              buyer,
              "/review-threads/" + note.id + "/comments",
              "POST",
              { body: "cannot reply" },
            )
          ).status,
          404,
        );
        const clientThreads = await data(
          await call(buyer, "/deliverable-versions/" + v1 + "/threads"),
        );
        assert.ok(!JSON.stringify(clientThreads).includes(sentinel));
        const clientActivity = await data(await call(buyer, "/projects/" + alpha.pid + "/activity"));
        assert.ok(Array.isArray(clientActivity.events));
        assert.ok(!JSON.stringify(clientActivity).includes(sentinel));
        assert.equal(
          (
            await db.tx(buyer.actor, (tx) =>
              tx.query("SELECT id FROM studio.review_threads WHERE id=$1", [
                note.id,
              ]),
            )
          ).rowCount,
          0,
        );
        assert.equal(
          (
            await db.tx(buyer.actor, (tx) =>
              tx.query(
                "SELECT id FROM studio.review_comments WHERE thread_id=$1",
                [note.id],
              ),
            )
          ).rowCount,
          0,
        );
        await assert.rejects(
          db.tx(buyer.actor, (tx) =>
            tx.query(
              "INSERT INTO studio.review_threads(project_id,version_id,author_id,kind,body,visibility) VALUES($1,$2,$3,'general','spoofed','internal')",
              [alpha.pid, v1, buyer.actor.id],
            ),
          ),
          { code: "42501" },
        );
        const { rows: tables } = await sql.query<{ tablename: string }>(
          "SELECT tablename FROM pg_tables WHERE schemaname='studio' AND tablename NOT IN ('review_threads','review_comments')",
        );
        assert.ok(tables.some(table => table.tablename === "outbox"));
        assert.ok(tables.some(table => table.tablename === "audit_events"));
        for (const { tablename } of tables) {
          const matches = await sql.query(
            `SELECT 1 FROM studio.${pg.escapeIdentifier(tablename)} AS row_data
             WHERE strpos(to_jsonb(row_data)::text, $1) > 0 LIMIT 1`,
            [sentinel],
          );
          assert.equal(matches.rowCount, 0, `Private review text persisted in studio.${tablename}`);
        }
      },
    );
    await t.test(
      "concurrent retries consume one round; changed feedback and exhausted budgets cannot bypass",
      async () => {
        const body = { versionId: v1, body: "One consolidated round" };
        const key = randomUUID();
        const results = await Promise.all([
          keyed(buyer, body, key),
          keyed(buyer, body, key),
        ]);
        const rows = await Promise.all(results.map(data));
        assert.equal(rows[0].id, rows[1].id);
        assert.equal(
          (
            await sql.query(
              "SELECT consumed FROM studio.revision_entitlements WHERE project_id=$1",
              [alpha.pid],
            )
          ).rows[0].consumed,
          1,
        );
        assert.equal(
          (
            await keyed(
              buyer,
              { ...body, body: "different feedback" },
              randomUUID(),
            )
          ).status,
          409,
        );
        await data(
          await call(
            manager,
            "/staff/revision-requests/" + rows[0].id + "/transitions",
            "POST",
            { state: "closed" },
          ),
        );
        assert.equal(
          (await keyed(buyer, { ...body, body: "second round" }, randomUUID()))
            .status,
          409,
        );
        assert.equal((await keyed(buyer, body, key)).status, 200);
      },
    );
    await t.test(
      "only staff can classify defects and paid scope requires accepted paid change workflow",
      async () => {
        const defect = {
          versionId: v1,
          body: "Correct studio export defect",
          classification: "defect",
        };
        assert.equal((await keyed(buyer, defect, randomUUID())).status, 403);
        const fixed = await data(await keyed(manager, defect, randomUUID()));
        assert.equal(
          (
            await sql.query(
              "SELECT consumed FROM studio.revision_entitlements WHERE project_id=$1",
              [alpha.pid],
            )
          ).rows[0].consumed,
          1,
        );
        await data(
          await call(
            manager,
            "/staff/revision-requests/" + fixed.id + "/transitions",
            "POST",
            { state: "closed" },
          ),
        );
        const paid = await keyed(
          buyer,
          {
            versionId: v1,
            body: "New deliverable outside scope",
            classification: "paid",
          },
          randomUUID(),
        );
        assert.equal(paid.status, 409);
        assert.equal((await paid.json()).error.code, "CHANGE_QUOTE_REQUIRED");

        await assert.rejects(
          db.tx(buyer.actor, (tx) =>
            tx.query(
              "INSERT INTO studio.revision_requests(project_id,version_id,actor_id,number,body,classification,state) VALUES($1,$2,$3,99,'bypass','defect','closed')",
              [alpha.pid, v1, buyer.actor.id],
            ),
          ),
          { code: "42501" },
        );
        const history = await data(
          await call(buyer, "/projects/" + alpha.pid + "/revision-requests"),
        );
        assert.equal(
          history.find((r: any) => r.id === fixed.id).classification,
          "defect",
        );
        assert.equal(
          (
            await sql.query(
              "SELECT consumed FROM studio.revision_entitlements WHERE project_id=$1",
              [alpha.pid],
            )
          ).rows[0].consumed,
          1,
        );
      },
    );

    await t.test(
      "bounded discussions reject excess writes instead of silently hiding new feedback",
      async () => {
        const thread = await data(
          await call(
            buyer,
            "/deliverable-versions/" + v1 + "/threads",
            "POST",
            { body: "Reply limit fixture", anchor: { kind: "general" } },
          ),
        );
        await sql.query(
          "INSERT INTO studio.review_comments(project_id,thread_id,author_id,body) SELECT $1,$2,$3,'reply '||n FROM generate_series(1,100) n",
          [alpha.pid, thread.id, buyer.actor.id],
        );
        assert.equal(
          (
            await call(
              buyer,
              "/review-threads/" + thread.id + "/comments",
              "POST",
              { body: "over limit" },
            )
          ).status,
          409,
        );
        assert.equal(
          (
            await data(
              await call(buyer, "/review-threads/" + thread.id + "/comments"),
            )
          ).length,
          100,
        );
        const existing = (
          await sql.query(
            "SELECT count(*)::int AS n FROM studio.review_threads WHERE version_id=$1 AND visibility='client'",
            [v1],
          )
        ).rows[0].n;
        await sql.query(
          "INSERT INTO studio.review_threads(project_id,version_id,author_id,kind,body) SELECT $1,$2,$3,'general','thread '||n FROM generate_series(1,$4::int) n",
          [alpha.pid, v1, buyer.actor.id, 100 - existing],
        );
        assert.equal(
          (
            await call(
              buyer,
              "/deliverable-versions/" + v1 + "/threads",
              "POST",
              { body: "cannot disappear", anchor: { kind: "general" } },
            )
          ).status,
          409,
        );
        assert.equal(
          (
            await data(
              await call(buyer, "/deliverable-versions/" + v1 + "/threads"),
            )
          ).length,
          100,
        );
      },
    );
    await t.test("F12 approvals are explicit, version-bound and revocable without payment", async () => {
      await sql.query("DELETE FROM studio.rate_buckets");
      const path = "/deliverable-versions/" + v1 + "/approvals";
      const versions = await data(await call(buyer, "/deliverables/" + deliverable + "/versions"));
      const original = versions.find((item: { id: string }) => item.id === v1);
      const body = { decision: "approved", expectedRevision: original.revision, termsHash: original.approval_terms_hash };
      const decide = (who: Identity, request = body, key = randomUUID()) => call(who, path, "POST", request, key);
      assert.equal(original.review_state, null);
      assert.equal((await decide(manager)).status, 403);
      assert.equal((await decide(collaborator)).status, 403);
      assert.equal((await decide(buyer, { ...body, termsHash: "0".repeat(64) })).status, 409);
      const key = randomUUID();
      const approval = await data(await decide(buyer, body, key));
      assert.deepEqual(await data(await decide(buyer, body, key)), approval);
      const history = (await sql.query(
        "SELECT actor_id,version_revision,terms_hash,idempotency_key_digest FROM studio.approvals WHERE version_id=$1",
        [v1],
      )).rows;
      assert.deepEqual(history, [{
        actor_id: buyer.actor.id, version_revision: original.revision,
        terms_hash: original.approval_terms_hash, idempotency_key_digest: digest(config.secret, key),
      }]);
      const revoked = await data(await decide(buyer, { ...body, decision: "revoked", expectedRevision: approval.revision }));
      assert.equal(revoked.decision, "revoked");
      const renewed = await data(await decide(buyer, { ...body, expectedRevision: revoked.revision }));
      const parent = (await sql.query("SELECT revision FROM studio.deliverables WHERE id=$1", [deliverable])).rows[0];
      const newer = await data(await call(manager, "/staff/deliverables/" + deliverable + "/versions", "POST", {
        expectedRevision: parent.revision, assets: [{ assetId: alpha.asset, role: "preview" }],
      }));
      const nextPath = "/staff/deliverable-versions/" + newer.id;
      const published = await data(await call(manager, nextPath + "/publish", "POST", { expectedRevision: newer.revision }));
      assert.equal((await decide(buyer, { ...body, expectedRevision: renewed.revision })).status, 409);
      assert.equal((await call(buyer, "/deliverable-versions/" + newer.id + "/approvals", "POST", body, randomUUID())).status, 409);
      await assert.rejects(db.tx(manager.actor, tx => tx.query(
        "DELETE FROM studio.version_assets WHERE version_id=$1", [newer.id],
      )), { code: "23514" });
      await data(await call(manager, nextPath + "/withdraw", "POST", { expectedRevision: published.revision, reason: "Replace preview" }));
      assert.equal((await decide(buyer, { ...body, expectedRevision: renewed.revision })).status, 409);
      const visible = await data(await call(buyer, "/deliverables/" + deliverable + "/versions"));
      assert.equal(visible.find((item: { id: string }) => item.id === v1).review_state, null);
    });
    await t.test("F20 assignment changes require a different authorized staff account and retain an audit reason", async () => {
      await sql.query("DELETE FROM studio.rate_buckets");
      const path="/staff/projects/"+alpha.pid+"/members";
      const change={userId:creative.actor.id,role:"creative",reason:"Assign the approved synthetic work"};
      assert.equal((await call(creative,path,"POST",change)).status,403);
      assert.equal((await call(support,path,"POST",change)).status,403);
      assert.equal((await call(creative,"/staff/payments/"+randomUUID()+"/refunds","POST",{amountMinor:"1",reason:"Test restricted access"})).status,403);
      assert.equal((await call(manager,path,"POST",{...change,userId:manager.actor.id})).status,403);
      assert.equal((await call(manager,"/staff/projects/"+beta.pid+"/members","POST",change)).status,404);
      assert.equal((await call(manager,path,"POST",change)).status,200);
      assert.equal((await call(creative,"/projects/"+alpha.pid)).status,200);
      const reason="Handover to another designer";
      assert.equal((await call(manager,path+"/"+creative.actor.id,"DELETE",{reason})).status,200);
      assert.equal((await call(creative,"/projects/"+alpha.pid)).status,404);
      const audit=(await sql.query("SELECT summary FROM studio.audit_events WHERE action='project.member_revoked' AND target_id=$1",
        [alpha.pid])).rows[0];
      assert.equal(audit.summary.reason,reason);
    });
  },
);

test("F11-03 report exports and notification templates never read review comment tables", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const file of ["reports.ts", "notifications.ts", "project-messages.ts"]) {
    const source = await readFile(new URL("../../apps/api/src/modules/" + file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /review_threads|review_comments/, file + " must not read review comment text");
  }
});
