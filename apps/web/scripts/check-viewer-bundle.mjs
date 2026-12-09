// F23-02: after `npm run build:next`, prove the 3D viewer (GLTFLoader/OrbitControls) is not in any
// page's initial scripts, yet still ships as a lazily loaded chunk.
import { spawn } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";

const port = 3907, origin = `http://127.0.0.1:${port}`;
const routes = ["/", "/work", "/services", "/pricing", "/about", "/contact", "/start", "/live", "/live/example"];
const marker = /THREE.GLTFLoader|KHR_draco_mesh_compression/; // strings inside the loader itself, not the wrapper
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], { stdio: "ignore" });
try {
  for (let i = 0; ; i++) {
    try { if ((await fetch(origin + "/health")).status < 500) break; } catch {}
    assert(i < 60, "server did not start");
    await new Promise((r) => setTimeout(r, 500));
  }
  const results = [];
  for (const route of routes) {
    const res = await fetch(origin + route, { redirect: "follow" });
    const html = await res.text();
    const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
    let bytes = 0;
    for (const src of scripts) {
      const js = await (await fetch(new URL(src, origin))).text();
      bytes += js.length;
      assert(!marker.test(js), `${route} initial script ${src} contains 3D viewer code`);
    }
    results.push({ route, status: res.status, scripts: scripts.length, kb: Math.round(bytes / 1024) });
  }
  const chunks = join(".next", "static", "chunks");
  const lazy = [];
  for (const file of await readdir(chunks, { recursive: true })) {
    if (file.endsWith(".js") && marker.test(await readFile(join(chunks, file), "utf8"))) lazy.push(file);
  }
  assert(lazy.length > 0, "viewer chunk missing from the build");
  console.table(results);
  console.log("PASS viewer code only in lazy chunks:", lazy.join(", "));
} finally {
  server.kill();
}
