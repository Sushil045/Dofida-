import test from "node:test";
import assert from "node:assert/strict";
import { normalizeScope, makeBrief, readRoute, sceneFrame } from "./domain.ts";

test("scope rejects unknown IDs, deduplicates, and preserves service catalog order", () => {
  assert.deepEqual(
    normalizeScope(["films", "listing", "listing", "<script>", "aplus"]),
    ["listing", "aplus", "films"],
  );
  assert.deepEqual(normalizeScope(null), []);
});
test("brief requires a service and real description; it remains an unsubmitted draft", () => {
  assert.throws(() => makeBrief([], "x", "Some details"), /service/i);
  assert.throws(() => makeBrief(["listing"], "Brand", "   "), /describe/i);
  const brief = makeBrief(
    ["listing", "unknown"],
    " A brand ",
    " My product launch ",
  );
  assert.equal(brief.status, "draft-not-submitted");
  assert.equal(brief.brand, "A brand");
  assert.deepEqual(brief.services, ["listing"]);
  assert.equal(brief.description, "My product launch");
});
test("detail routes decode safely and reject malformed/unknown paths", () => {
  assert.deepEqual(readRoute("/work/soft-form/"), {
    kind: "project",
    slug: "soft-form",
  });
  assert.deepEqual(readRoute("/work/%ZZ"), { kind: "not-found" });
  assert.deepEqual(readRoute("/work/no-such-project"), { kind: "not-found" });
  assert.deepEqual(readRoute("/"), { kind: "home" });
});
test("scroll scene is deterministic, clamped, and reversible without elapsed-time dependencies", () => {
  assert.deepEqual(sceneFrame(0.4), sceneFrame(0.4));
  assert.equal(sceneFrame(-1).progress, 0);
  assert.equal(sceneFrame(4).progress, 1);
  assert.ok(sceneFrame(0.9).cameraZ < sceneFrame(0.2).cameraZ);
  assert.equal(sceneFrame(NaN).progress, 0);
  const forward = sceneFrame(0.35);
  sceneFrame(0.95);
  assert.deepEqual(sceneFrame(0.35), forward);
});
