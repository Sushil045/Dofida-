import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const cdp = process.env.DOFIDA_CDP_MODULE ?? resolve(
  homedir(), ".agents/skills/design-taste-frontend/scripts/lib/cdp.mjs",
);
const { Browser, sleep } = await import(pathToFileURL(cdp).href);
const output = resolve(process.argv[2] ?? ".taste-skill/dofida-f03");
await mkdir(output, { recursive: true });
const nextPort = process.env.DOFIDA_NEXT_TEST_PORT ?? "43103";
const vitePort = process.env.DOFIDA_VITE_TEST_PORT ?? "43104";
const next = `http://127.0.0.1:${nextPort}`;
const vite = `http://127.0.0.1:${vitePort}`;
const children = [];
const results = [];
let browser;

function serve(script, args) {
  const child = spawn(process.execPath, [resolve(script), ...args], {
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(child);
  child.stdout.pipe(process.stdout, { end: false });
  child.stderr.pipe(process.stderr, { end: false });
  return child;
}

async function waitForServer(origin, child) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline && child.exitCode === null) {
    try {
      if ((await fetch(origin, { signal: AbortSignal.timeout(1000) })).ok) return;
    } catch {}
    await sleep(200);
  }
  throw new Error(`Local test server failed: ${origin}`);
}

async function until(page, predicate, label, timeout = 9000) {
  const deadline = Date.now() + timeout;
  do {
    if (await page.eval(predicate)) return;
    await sleep(120);
  } while (Date.now() < deadline);
  assert.fail(label);
}

const screenshot = (page, name) => page.screenshot({ path: resolve(output, name) });
const media = (page, value) => page.send("Emulation.setEmulatedMedia", {
  features: [{ name: "prefers-reduced-motion", value }],
});

try {
  const nextServer = serve("node_modules/next/dist/bin/next", ["start", "--hostname", "127.0.0.1", "--port", nextPort]);
  const viteServer = serve("node_modules/vite/bin/vite.js", ["preview", "--host", "127.0.0.1", "--port", vitePort, "--strictPort"]);
  await Promise.all([waitForServer(next, nextServer), waitForServer(vite, viteServer)]);

  const publicRoutes = [
    ["/", "Explore services"],
    ["/services", "Creative services"],
    ["/work", "Original concept studies"],
    ["/about", "About DOFIDA"],
    ["/process", "Interactive example"],
    ["/contact", "Prepare a project brief"],
    ["/start", "What does your product need"],
    ["/live", "sign-in is unavailable"],
    ["/privacy", "privacy notice is being prepared"],
    ["/terms", "terms are being prepared"],
    ["/refunds", "refund policy is being prepared"],
    ["/accessibility", "Skip to content"],
    ["/work/soft-form", "Original concept study"],
  ];
  for (const [path, text] of publicRoutes) {
    const response = await fetch(next + path, { redirect: "manual" });
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.ok(html.includes(text), `Server HTML missing expected content for ${path}`);
    if (["/privacy", "/terms", "/refunds", "/live"].includes(path)) {
      assert.match(html, /<meta name="robots" content="noindex/);
    }
  }
  for (const path of ["/not-a-page", "/work/private-draft", "/live/projects", "/api/admin"]) {
    assert.equal((await fetch(next + path, { redirect: "manual" })).status, 404, path);
  }
  results.push({ publicRoutes: publicRoutes.length, unexposedRoutes: 4 });

  const catalogHtml = await (await fetch(next + "/services")).text();
  const servicePaths = [...new Set([...catalogHtml.matchAll(/href="(\/services\/[a-z-]+)"/g)].map(match => match[1]))];
  assert.equal(servicePaths.length, 25);
  await Promise.all(servicePaths.map(async path => {
    const response = await fetch(next + path);
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), /What to provide/);
  }));
  assert.equal((await fetch(next + "/services/private-draft")).status, 404);
  assert.equal((await fetch(next + "/insights")).status, 200);
  assert.equal((await fetch(next + "/insights/private-draft")).status, 404);
  assert.equal((await fetch(next + "/portfolio-media/private-original")).status, 404);
  const standard = { mode: "standard", currency: "INR", packageId: "listing-image-scope", version: 1 };
  const scope = (payload, origin) => fetch(next + "/api/scope", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(origin && { Origin: origin }) },
    body: JSON.stringify(payload),
  });
  const standardReview = await scope(standard);
  assert.equal(standardReview.status, 200);
  assert.equal((await standardReview.json()).checkoutAvailable, false);
  assert.equal((await scope(standard, next)).status, 200);
  assert.equal((await scope({ ...standard, totalMinor: "0" })).status, 422);
  assert.equal((await scope(standard, "https://other.example")).status, 403);
  assert.equal((await scope(standard, `http://localhost:${nextPort}`)).status, 403);
  assert.equal((await scope({ ...standard, excess: "x".repeat(25000) })).status, 413);
  results.push({ catalogDetails: servicePaths.length, package: "versioned, unpriced", apiDenials: "override, cross-origin, oversized" });

  browser = await Browser.launch();
  const page = await browser.newPage();
  const consoleErrors = [];
  browser.on(page.sessionId, "Runtime.consoleAPICalled", event => {
    if (event.type === "error") consoleErrors.push(event.args.map(arg => arg.value ?? arg.description).join(" "));
  });

  const frame = () => ({
    title: document.querySelector("h1").innerText,
    services: [...document.querySelectorAll(".service-list h3")].map(item => item.innerText),
    overflow: document.documentElement.scrollWidth > innerWidth,
    font: getComputedStyle(document.querySelector("h1")).fontFamily,
  });
  let desktop;
  for (const [name, origin] of [["vite", vite], ["next", next]]) {
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(origin, { settleMs: 150 });
    await until(page, () => document.querySelector(".cosmic")?.dataset.rendered === "webgl", "Desktop scene did not initialize");
    const actual = await page.eval(frame);
    assert.equal(actual.overflow, false);
    if (desktop) assert.deepEqual(actual, desktop);
    desktop = actual;
    await screenshot(page, `${name}-desktop.jpg`);
    await page.setViewport({ width: 390, height: 844, mobile: true });
    await page.goto(origin, { settleMs: 150 });
    await until(page, () => document.querySelectorAll("canvas").length === 1, "Phone scene did not initialize");
    assert.equal((await page.eval(frame)).overflow, false);
    await screenshot(page, `${name}-phone.jpg`);
  }

  await page.eval(() => document.querySelector(".menu-toggle").click());
  await until(page, () => document.querySelector('.mobile-nav a[href="/live"]') !== null, "Phone Live entry unavailable");
  await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await until(page, () => document.activeElement?.matches(".menu-toggle") && !document.querySelector(".mobile-nav"), "Escape did not return focus to the mobile menu button");

  await page.eval(() => document.querySelector(".hero .button.primary").click());
  await until(page, () => location.hash === "#services" && document.querySelector("#services").getBoundingClientRect().top < 350, "Services action did not scroll to the section");
  await sleep(700);
  await screenshot(page, "next-phone-services.jpg");

  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(next, { settleMs: 150 });
  await until(page, () => !document.querySelector(".intro-replay").disabled, "Replay never became available");
  await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  await until(page, () => document.activeElement?.matches(".skip-link"), "Skip link is not first keyboard stop");
  await page.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await until(page, () => document.activeElement?.id === "main", "Skip link did not focus main content");
  await page.eval(() => scrollTo({ top: document.querySelector(".hero").offsetHeight / 2, behavior: "instant" }));
  await until(page, () => Number(document.querySelector(".cosmic").dataset.wave) > 0.75, "Scroll-driven light wave missing");
  await screenshot(page, "next-desktop-wave.jpg");
  await page.eval(() => document.querySelector(".intro-replay").click());
  await until(page, () => Number(document.querySelector(".cosmic").dataset.starPhase) < 0.2, "Replay did not reset the star");
  await page.eval(() => document.querySelector(".motion-control").click());
  await until(page, () => document.querySelector(".intro-replay").disabled && document.querySelector(".motion-control").getAttribute("aria-pressed") === "true", "Pause did not disable replay");
  await page.eval(() => document.querySelector(".motion-control").click());

  await page.eval(() => document.querySelector("#services").scrollIntoView({ behavior: "instant" }));
  await until(page, () => getComputedStyle(document.querySelector("#services .section-head")).opacity === "1", "Services heading did not settle to full visibility");
  await screenshot(page, "next-desktop-services.jpg");

  for (let i = 0; i < 2; i++) {
    await media(page, "reduce");
    await until(page, () => document.querySelectorAll("canvas").length === 0 && document.querySelector(".motion-control").disabled, "Reduced motion did not release the canvas");
    await media(page, "no-preference");
    await until(page, () => document.querySelectorAll("canvas").length === 1 && !document.querySelector(".intro-replay").disabled, "Motion did not restore exactly one canvas");
  }
  await page.setViewport({ width: 390, height: 844, mobile: true });
  await media(page, "reduce");
  await page.goto(next, { settleMs: 150 });
  await until(page, () => document.querySelector(".cosmic").dataset.rendered === "reduced", "Reduced motion did not start static");
  assert.equal(await page.eval(() => document.querySelectorAll("canvas").length), 0);
  await screenshot(page, "next-phone-reduced.jpg");
  results.push({ desktop, phone: "390×844", keyboard: "skip, menu focus and Escape", motion: "single canvas, wave, replay, pause, reduced-motion cleanup and restoration" });

  const fallback = await browser.newPage();
  await fallback.send("Page.addScriptToEvaluateOnNewDocument", {
    source: "HTMLCanvasElement.prototype.getContext = () => null;",
  });
  await fallback.goto(next, { settleMs: 150 });
  await until(fallback, () => document.querySelector(".cosmic").dataset.rendered === "fallback", "WebGL failure did not fall back");
  assert.equal(await fallback.eval(() => document.querySelectorAll("canvas").length), 0);
  assert.equal(await fallback.eval(() => document.querySelector(".intro-replay").disabled), true);
  assert.equal(await fallback.eval(() => document.querySelector("#services").hidden), false);
  await fallback.close();

  await page.setViewport({ width: 320, height: 720, mobile: true });
  await page.goto(next + "/contact", { settleMs: 200 });
  assert.deepEqual(await page.eval(() => ({
    heading: document.querySelector("main h1").innerText,
    overflow: document.documentElement.scrollWidth > innerWidth,
    covered: document.querySelector("header").getBoundingClientRect().bottom >
      document.querySelector("main h1").getBoundingClientRect().top,
  })), { heading: "Contact", overflow: false, covered: false });
  await screenshot(page, "next-narrow-contact.jpg");
  await page.setViewport({ width: 390, height: 844, mobile: true });

  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(next + "/services", { settleMs: 200 });
  assert.equal(await page.eval(() => document.querySelectorAll(".catalog-group").length), 6);
  await screenshot(page, "catalog-desktop.jpg");
  await page.eval(() => {
    const select = document.querySelector(".catalog-directory select");
    select.value = "operations";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await until(page, () => document.querySelectorAll(".catalog-group").length === 1 && Boolean(document.querySelector("#catalog-operations")), "Catalog filter did not update");
  await page.setViewport({ width: 390, height: 844, mobile: true });
  await page.goto(next + "/services/channel-syndication", { settleMs: 200 });
  assert.equal(await page.eval(() => document.querySelector(".catalog-detail .button").getAttribute("href")), "/start?service=channel-syndication");
  assert.equal((await page.eval(frame)).overflow, false);
  await screenshot(page, "service-phone.jpg");

  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(next + "/work", { settleMs: 250 });
  assert.equal(await page.eval(() => document.querySelectorAll(".work-grid article").length), 3);
  await screenshot(page, "work-desktop.jpg");
  await page.eval(() => [...document.querySelectorAll(".filter button")].find(button => button.textContent.trim() === "Films & motion").click());
  await until(page, () => document.querySelectorAll(".work-grid article").length === 1, "Concept service filter did not narrow the work");
  await page.setViewport({ width: 390, height: 844, mobile: true });
  await page.goto(next + "/work/kinetic-form", { settleMs: 200 });
  assert.match(await page.eval(() => document.querySelector(".project-detail img").alt), /Original/);
  assert.equal((await page.eval(frame)).overflow, false);
  assert.equal(await page.eval(() => document.querySelectorAll(".editorial-comparison").length), 0);
  await screenshot(page, "work-detail-phone.jpg");
  results.push({ portfolio: "labeled concept filter, readable image alt, direct detail refresh and no invented comparison" });

  const mutations = [];
  browser.on(page.sessionId, "Network.requestWillBeSent", event => {
    if (!["GET", "HEAD"].includes(event.request.method)) mutations.push(new URL(event.request.url).pathname);
  });
  await page.send("Network.enable");
  await page.goto(next + "/start?service=channel-syndication", { settleMs: 200 });
  await until(page, () => document.querySelector(".scope-line select").value === "channel-syndication", "Service was not carried to scope");
  await page.eval(() => {
    const format = document.querySelectorAll(".scope-line select")[2];
    format.value = "CSV";
    format.dispatchEvent(new Event("change", { bubbles: true }));
    document.querySelector('.scope-line input[type="number"]').focus();
  });
  await page.eval(() => {
    const quantity = document.querySelector('.scope-line input[type="number"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(quantity, "3");
    quantity.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.eval(() => document.querySelector(".catalog-scope form").requestSubmit());
  await until(page, () => Boolean(document.querySelector(".scope-review, .catalog-scope [role='alert']")), "Scope validation did not return a result");
  const scopeResult = await page.eval(() => ({
    review: document.querySelector(".scope-review")?.innerText,
    alert: document.querySelector(".catalog-scope [role='alert']")?.innerText,
  }));
  assert.match(scopeResult.review ?? "", /3 × Amazon feed · CSV/, JSON.stringify(scopeResult));
  assert.equal((await page.eval(frame)).overflow, false);
  await screenshot(page, "scope-phone.jpg");
  await page.eval(() => document.querySelector(".scope-review").scrollIntoView({ behavior: "instant" }));
  await screenshot(page, "scope-phone-review.jpg");
  await page.eval(() => {
    const createObjectURL = URL.createObjectURL.bind(URL);
    URL.createObjectURL = blob => {
      blob.text().then(text => window.scopeDraftText = text);
      return createObjectURL(blob);
    };
    document.querySelector(".scope-review button").click();
  });
  await until(page, () => window.scopeDraftText?.includes("3 × Amazon feed") && window.scopeDraftText.includes("CSV") && window.scopeDraftText.includes("not submitted"), "Download lost the selected deliverable, format, quantity or draft label");
  await page.goto(next + "/start", { settleMs: 200 });
  await until(page, () => document.querySelector(".scope-line select").value === "channel-syndication" && document.querySelector('.scope-line input[type="number"]').value === "3", "Scope was not restored after navigation");
  await page.eval(() => document.querySelectorAll('[name="scope-mode"]')[1].click());
  await until(page, () => document.querySelector(".catalog-scope form").innerText.includes("unavailable for online purchase"), "Standard package price state is unclear");
  await page.eval(() => document.querySelector(".catalog-scope form").requestSubmit());
  await until(page, () => document.querySelector(".scope-review")?.innerText.includes("Feature graphic"), "Package review lost its fixed deliverables");
  assert.deepEqual(mutations, ["/api/scope", "/api/scope"]);
  assert.deepEqual(page.consoleErrors, []);
  assert.deepEqual(consoleErrors, []);
  results.push({ fallback: "no canvas or blocked content", brief: "service preselected, saved, restored and downloaded; only scope-validation POSTs", runtimeErrors: [] });
  console.log(JSON.stringify(results, null, 2));
} finally {
  await writeFile(resolve(output, "checks.json"), JSON.stringify(results, null, 2));
  try {
    await browser?.close();
  } finally {
    for (const child of children) child.kill();
  }
}
