import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

const url = new URL(process.env.MIGRATION_DATABASE_URL ?? "");
if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
  throw new Error("Run this check against local PostgreSQL");
}
const client = new pg.Client({ connectionString: url.href });
await client.connect();
try {
  await client.query("BEGIN");
  const subject = randomUUID();
  const email = subject + "@example.test";
  const { rows: [customer] } = await client.query(
    "INSERT INTO studio.users(email) VALUES ($1) RETURNING id", [email],
  );
  await client.query("INSERT INTO studio.better_auth_identity_links(subject,user_id) VALUES ($1,$2)",
    [subject, customer.id]);
  const lookup = (id, address) => client.query("SELECT * FROM studio.better_auth_customer($1,$2)", [id, address]);
  await client.query("SET LOCAL ROLE studio_api");
  assert.equal((await lookup(subject, email)).rows[0]?.user_id, customer.id);
  assert.equal((await lookup(randomUUID(), email)).rowCount, 0);
  assert.equal((await lookup(subject, "wrong@example.test")).rowCount, 0);
  const { rows: [permissions] } = await client.query(
    "SELECT has_table_privilege(current_user,'studio.better_auth_identity_links','INSERT') AS can_link",
  );
  assert.equal(permissions.can_link, false);
  await client.query("RESET ROLE");
  await client.query("UPDATE studio.users SET disabled=true WHERE id=$1", [customer.id]);
  await client.query("SET LOCAL ROLE studio_api");
  assert.equal((await lookup(subject, email)).rowCount, 0);
  console.log("Better Auth identity link verified as studio_api.");
} finally {
  await client.query("ROLLBACK");
  await client.end();
}
