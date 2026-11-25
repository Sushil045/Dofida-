import { implementedRegistry } from "../apps/api/src/app.js";
import { parseConfig } from "../apps/api/src/platform/config.js";
import { Database } from "../apps/api/src/platform/database.js";

// Registration is pure. This URL is never connected to and no env file is loaded.
const config = parseConfig({
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://unused@127.0.0.1:1/openapi_export",
  TOKEN_SECRET: "00".repeat(32),
  ENVELOPE_KEY: "00".repeat(32),
});
const db = new Database(config.databaseUrl, config.databasePoolMax);
try {
  process.stdout.write(JSON.stringify(implementedRegistry(config, db).document(false), null, 2) + "\n");
} finally {
  await db.close();
}
