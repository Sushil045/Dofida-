import { parseConfig } from "./platform/config.js";
import { buildApp } from "./app.js";
const config = parseConfig(process.env);
const { app, db } = await buildApp(config);
await app.listen(config.port, config.host);
console.log(`Backend listening on http://${config.host}:${config.port}/api/v1`);
let closing = false;
const stop = async () => {
  if (closing) return;
  closing = true;
  await app.close();
  await db.close();
};
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
