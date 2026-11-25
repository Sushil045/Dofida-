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
  "F08 tenant authorization under studio_api",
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
    ) {
      return fetch(api + path, {
        method,
        headers: {
          cookie: "studio=" + who.access,
          "x-csrf-token": who.csrf,
          ...(body && { "content-type": "application/json" }),
        },
        body: body && JSON.stringify(body),
      });
    }
    const data = async (response: Response) => {
      assert.equal(response.status, 200);
      return (await response.json()).data;
    };

    await t.test(
      "two tenants, private rows, billing, project membership and file grants",
      async () => {
        const projects = await db.tx(buyer.actor, (tx) =>
          tx.query("SELECT id FROM studio.projects ORDER BY title"),
        );
        assert.deepEqual(
          projects.rows.map((row) => row.id),
          [alpha.pid],
        );
        assert.equal(
          (
            await db.tx(buyer.actor, (tx) =>
              tx.query(
                "SELECT count(*)::int AS count FROM studio.projects WHERE title ILIKE 'Beta%'",
              ),
            )
          ).rows[0].count,
          0,
        );
        assert.equal(
          (
            await db.tx(buyer.actor, (tx) =>
              tx.query(
                "UPDATE studio.projects SET title='blocked' WHERE id=$1",
                [beta.pid],
              ),
            )
          ).rowCount,
          0,
        );
        assert.equal(
          (
            await db.tx(buyer.actor, (tx) =>
              tx.query("SELECT id FROM studio.quote_revisions WHERE id=$1", [
                beta.revision,
              ]),
            )
          ).rowCount,
          0,
        );
        assert.equal(
          (await call(collaborator, "/projects/" + alpha.pid)).status,
          200,
        );
        assert.equal(
          (await call(collaborator, "/projects/" + alphaHidden.pid)).status,
          404,
        );
        assert.equal((await call(buyer, "/projects/" + beta.pid)).status, 404);
        assert.equal(
          (await call(billing, "/projects/" + alpha.pid)).status,
          404,
        );
        assert.equal(
          (await call(billing, "/orders/" + alpha.order)).status,
          200,
        );
        assert.equal(
          (await call(billing, "/orders/" + beta.order)).status,
          404,
        );
        assert.equal(
          (await call(creative, "/projects/" + alpha.pid)).status,
          200,
        );
        assert.equal(
          (await call(creative, "/projects/" + beta.pid)).status,
          404,
        );
        for (const [member, inaccessible] of [[buyer, beta], [collaborator, alphaHidden]] as const) {
          for (const variant of ["preview", "original"]) {
            assert.equal(
              (await call(member, "/assets/" + inaccessible.asset + "/downloads", "POST", { variant })).status,
              404,
            );
          }
        }
        const ticket = await data(
          await call(buyer, "/assets/" + alpha.asset + "/downloads", "POST", {
            variant: "original",
          }),
        );
        assert.match(ticket.path, /^\/api\/v1\/downloads\//);
        assert.equal(
          (
            await db.tx(undefined, (tx) =>
              tx.query("SELECT * FROM studio.download_tickets"),
            )
          ).rowCount,
          0,
        );
        assert.equal(
          (await call(manager, "/projects/" + alpha.pid)).status,
          404,
        );
        await sql.query(
          "UPDATE studio.client_members SET revoked_at=now() WHERE client_id=$1 AND user_id=$2",
          [first, collaborator.actor.id],
        );
        assert.equal(
          (await call(collaborator, "/projects/" + alpha.pid)).status,
          404,
        );
        await sql.query(
          "UPDATE studio.project_members SET revoked_at=now() WHERE project_id=$1 AND user_id=$2",
          [alpha.pid, creative.actor.id],
        );
        assert.equal(
          (await call(creative, "/projects/" + alpha.pid)).status,
          404,
        );
      },
    );

    await t.test(
      "transaction-local pin and session context clear after commit and rollback",
      async () => {
        let pid = 0;
        await db.tx(buyer.actor, async (tx) => {
          pid = (await tx.query("SELECT pg_backend_pid() AS pid")).rows[0].pid;
          assert.equal(
            (await tx.query("SELECT id FROM studio.projects")).rowCount,
            1,
          );
          await tx.query(
            "SELECT set_config('studio.organization_id',$1,true)",
            [second],
          );
          assert.equal(
            (await tx.query("SELECT id FROM studio.projects")).rowCount,
            0,
          );
        });
        await assert.rejects(
          db.tx(other.actor, async (tx) => {
            assert.equal(
              (await tx.query("SELECT pg_backend_pid() AS pid")).rows[0].pid,
              pid,
            );
            assert.deepEqual(
              (await tx.query("SELECT id FROM studio.projects")).rows,
              [{ id: beta.pid }],
            );
            throw Error("fixture rollback");
          }),
          /fixture rollback/,
        );
        assert.equal(
          (
            await db.tx(undefined, (tx) =>
              tx.query("SELECT id FROM studio.projects"),
            )
          ).rowCount,
          0,
        );
        assert.equal(
          (
            await db.tx(
              { ...buyer.actor, sessionId: other.actor.sessionId },
              (tx) => tx.query("SELECT id FROM studio.projects"),
            )
          ).rowCount,
          0,
        );
        assert.equal(
          (
            await db.tx({ ...adminUser.actor, mfa: false }, (tx) =>
              tx.query("SELECT studio.recent_admin() AS ok"),
            )
          ).rows[0].ok,
          false,
        );
        await assert.rejects(db.pool.query("SET ROLE studio_policy"), {
          code: "42501",
        });
      },
    );

    await t.test(
      "safe bootstrap, invitation isolation, cross-tenant admin and suspension",
      async () => {
        const created = await data(
          await call(buyer, "/organizations", "POST", {
            name: "Second brand organization",
          }),
        );
        const list = await data(await call(buyer, "/organizations"));
        assert.deepEqual(
          new Set(list.map((row: { id: string }) => row.id)),
          new Set([first, created.id]),
        );
        const brand = await data(
          await call(
            buyer,
            "/organizations/" + created.id + "/brands",
            "POST",
            { name: "Brand one" },
          ),
        );
        const ownBrand = await data(
          await call(buyer, "/organizations/" + first + "/brands", "POST", {
            name: "Alpha brand",
          }),
        );
        assert.equal(
          (
            await call(buyer, "/projects/" + alpha.pid + "/brand", "PATCH", {
              brandId: brand.id,
            })
          ).status,
          404,
        );
        assert.equal(
          (
            await data(
              await call(buyer, "/projects/" + alpha.pid + "/brand", "PATCH", {
                brandId: ownBrand.id,
              }),
            )
          ).brand_id,
          ownBrand.id,
        );
        assert.equal(
          (await call(other, "/organizations/" + created.id + "/brands"))
            .status,
          404,
        );
        await assert.rejects(
          sql.query("UPDATE studio.projects SET brand_id=$1 WHERE id=$2", [
            brand.id,
            alpha.pid,
          ]),
          { code: "23503" },
        );
        assert.equal(
          (
            await call(
              buyer,
              "/organizations/" + first + "/invitations",
              "POST",
              { email: other.email, role: "owner" },
            )
          ).status,
          400,
        );
        await data(
          await call(
            buyer,
            "/organizations/" + first + "/invitations",
            "POST",
            { email: other.email, role: "viewer" },
          ),
        );
        const message = (
          await sql.query(
            "SELECT ciphertext FROM studio.secure_envelopes ORDER BY expires_at DESC LIMIT 1",
          )
        ).rows[0];
        const invitation = unseal<{ invitation: string }>(
          config.envelopeKey,
          message.ciphertext,
        ).invitation;
        assert.equal(
          (
            await call(billing, "/organizations/invitations/accept", "POST", {
              invitation,
            })
          ).status,
          404,
        );
        const staffAttempt = await call(
          other,
          "/staff/invitations/accept",
          "POST",
          { invitation },
        );
        assert.equal(staffAttempt.status, 403);
        assert.equal(
          (await staffAttempt.json()).error.code,
          "INVALID_INVITATION",
        );
        assert.deepEqual(
          await data(
            await call(other, "/organizations/invitations/accept", "POST", {
              invitation,
            }),
          ),
          { organizationId: first },
        );
        assert.equal(
          (
            await call(other, "/organizations/invitations/accept", "POST", {
              invitation,
            })
          ).status,
          404,
        );
        assert.equal((await call(other, "/projects/" + alpha.pid)).status, 404);
        await data(
          await call(
            buyer,
            "/organizations/" + first + "/members/" + other.actor.id,
            "DELETE",
          ),
        );
        const reason = { purpose: "Review organization support request" };
        assert.equal(
          (
            await call(
              lowAdmin,
              "/staff/organizations/" + second + "/inspect",
              "POST",
              reason,
            )
          ).status,
          403,
        );
        assert.equal(
          (
            await call(
              manager,
              "/staff/organizations/" + second + "/inspect",
              "POST",
              reason,
            )
          ).status,
          403,
        );
        assert.equal(
          (await call(adminUser, "/projects/" + beta.pid)).status,
          404,
        );
        await sql.query(
          "UPDATE studio.sessions SET created_at=now()-interval '11 minutes' WHERE id=$1",
          [adminUser.actor.sessionId],
        );
        assert.equal(
          (
            await call(
              adminUser,
              "/staff/organizations/" + second + "/inspect",
              "POST",
              reason,
            )
          ).status,
          403,
        );
        await sql.query(
          "UPDATE studio.sessions SET created_at=now() WHERE id=$1",
          [adminUser.actor.sessionId],
        );
        assert.equal(
          (
            await data(
              await call(
                adminUser,
                "/staff/organizations/" + second + "/inspect",
                "POST",
                reason,
              ),
            )
          ).id,
          second,
        );
        assert.equal(
          (await call(adminUser, "/projects/" + beta.pid)).status,
          404,
        );
        const assignment =
          "/staff/organizations/" + second + "/access/" + manager.actor.id;
        await data(
          await call(adminUser, assignment, "PUT", { ...reason, active: true }),
        );
        assert.equal(
          (await call(manager, "/projects/" + beta.pid)).status,
          200,
        );
        await data(
          await call(adminUser, assignment, "PUT", {
            ...reason,
            active: false,
          }),
        );
        assert.equal(
          (await call(manager, "/projects/" + beta.pid)).status,
          404,
        );
        await data(
          await call(
            adminUser,
            "/staff/users/" + other.actor.id + "/revoke",
            "POST",
            {},
          ),
        );
        assert.equal((await call(other, "/projects/" + beta.pid)).status, 401);
        const events = await sql.query(
          "SELECT action,summary FROM studio.audit_events WHERE target_id=$1 AND action LIKE 'admin.%'",
          [second],
        );
        assert.equal(events.rowCount, 3);
        assert(
          events.rows.every((row) => row.summary.purpose === reason.purpose),
        );
        const inspect = "/staff/organizations/" + second + "/inspect";
        const supportGrant =
          "/staff/organizations/" + second + "/support/" + support.actor.id;
        assert.equal(
          (await call(support, inspect, "POST", reason)).status,
          404,
        );
        await data(
          await call(adminUser, supportGrant, "PUT", {
            ...reason,
            minutes: 15,
          }),
        );
        assert.equal(
          (await data(await call(support, inspect, "POST", reason))).id,
          second,
        );
        assert.equal(
          (
            await call(
              support,
              "/staff/organizations/" + first + "/inspect",
              "POST",
              reason,
            )
          ).status,
          404,
        );
        assert.equal(
          (await call(support, "/projects/" + beta.pid)).status,
          404,
        );
        assert.equal(
          (await call(support, "/orders/" + beta.order)).status,
          404,
        );
        await sql.query(
          "UPDATE studio.support_access SET expires_at=now()-interval '1 second' WHERE client_id=$1",
          [second],
        );
        assert.equal(
          (await call(support, inspect, "POST", reason)).status,
          404,
        );
      },
    );

    await t.test(
      "forced RLS and Data API grants are enforced on the database",
      async () => {
        const tables = [
          "clients",
          "brands",
          "client_members",
          "project_members",
          "staff_client_members",
          "client_invitations",
          "projects",
          "assets",
          "invitations",
          "support_access",
          "quote_revisions",
          "orders",
          "policy_acceptances",
          "tracking_grants",
          "tracking_sessions",
          "download_tickets",
        ];
        const result = await sql.query(
          `SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class
      WHERE relnamespace='studio'::regnamespace AND relname=ANY($1)`,
          [tables],
        );
        assert.equal(result.rowCount, tables.length);
        assert(
          result.rows.every(
            (row) => row.relrowsecurity && row.relforcerowsecurity,
          ),
        );
        for (const role of [
          "anon",
          "authenticated",
          "service_role",
          "authenticator",
        ]) {
          const rights = (
            await sql.query(
              `SELECT has_schema_privilege($1,'studio','USAGE') AS studio,
        has_schema_privilege($1,'dofida','USAGE') AS dofida,
        has_function_privilege($1,'studio.inspect_organization(uuid,text)','EXECUTE') AS inspect,
        has_table_privilege($1,'dofida.fixture_private','SELECT') AS private`,
              [role],
            )
          ).rows[0];
          assert.deepEqual(rights, {
            studio: false,
            dofida: false,
            inspect: false,
            private: false,
          });
          await sql.query("BEGIN");
          try {
            await sql.query("SET LOCAL ROLE " + role);
            await assert.rejects(sql.query("SELECT id FROM studio.clients"), {
              code: "42501",
            });
          } finally {
            await sql.query("ROLLBACK");
          }
        }
      },
    );
  },
);
