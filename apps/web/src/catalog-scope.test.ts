import assert from "node:assert/strict";
import test from "node:test";
import { calculateScope } from "./catalog-scope.ts";
import { catalog, catalogServices, deliveryFormats, standardPackageGroups, standardPackages } from "./service-catalog.ts";

test("all eleven service areas have distinct scoped deliverables", () => {
  assert.equal(catalog.length, 11);
  assert.equal(catalogServices.length, 45);
  assert.equal(new Set(catalogServices.map(service => service.id)).size, 45);
  for (const service of catalogServices) {
    const output = service.outputs[0];
    const format = deliveryFormats(service.id, output)[0];
    const review = calculateScope({ mode: "custom", currency: "USD", lines: [
      { serviceId: service.id, output, format, quantity: 2 },
    ] });
    assert.equal(review.totalUnits, 2);
    assert.equal(review.lines[0]?.title, service.title);
    assert.equal(review.checkoutAvailable, false);
  }
});

test("standard package versions keep immutable deliverables and remain unpriced", () => {
  assert.deepEqual(standardPackageGroups.map(group => group.id), catalog.map(group => group.id));
  assert.ok(standardPackageGroups.every(group => group.packages.length > 0));
  assert.deepEqual(standardPackageGroups.flatMap(group => group.packages.map(item => item.id)).sort(),
    standardPackages.map(item => item.id).sort());
  for (const item of standardPackages) {
    const input = { mode: "standard", currency: "INR", packageId: item.id, version: item.version };
    const review = calculateScope(input);
    assert.deepEqual(review.lines.map(({ title: _title, ...line }) => line), item.lines);
    assert.equal(review.pricing, "on-request");
    assert.equal(review.checkoutAvailable, false);
    assert.throws(() => calculateScope({ ...input, version: -1 }));
    assert.throws(() => calculateScope({ ...input, totalMinor: "1" }));
  }
});

test("custom scope rejects unknown output and format combinations, duplicates and quantity tampering", () => {
  const valid = { serviceId: "web-motion", output: "Lottie animation", format: "Lottie JSON", quantity: 1 };
  const scope = (lines: unknown[]) => calculateScope({ mode: "custom", currency: "USD", lines });
  assert.equal(scope([valid]).totalUnits, 1);
  assert.throws(() => scope([{ ...valid, serviceId: "private" }]));
  assert.throws(() => scope([{ ...valid, output: "Hover interaction" }]));
  assert.throws(() => scope([{ ...valid, quantity: 0 }]));
  assert.throws(() => scope([{ ...valid, quantity: 1.5 }]));
  assert.throws(() => scope([valid, valid]));
  assert.throws(() => scope([]));
});

test("a brief distinguishes identical deliverables for two products and validates package assignments", () => {
  const products = [
    { id: "bottle", name: "Bottle", url: "https://example.com/bottle" },
    { id: "refill", name: "Refill", url: "" },
  ];
  const line = { serviceId: "listing-images", output: "Main image", format: "JPEG", quantity: 1 };
  const draft = { mode: "custom", currency: "USD", products, notes: "Use the new label.", lines: [
    { ...line, productId: "bottle" }, { ...line, productId: "refill" },
  ] };
  const review = calculateScope(draft);
  assert.deepEqual(review.products, products);
  assert.deepEqual(review.lines.map(item => item.productId), ["bottle", "refill"]);
  assert.equal(review.notes, "Use the new label.");
  assert.throws(() => calculateScope({ ...draft, products: products.slice(0, 1) }));
  assert.throws(() => calculateScope({ ...draft, products: [{ ...products[0], url: "javascript:alert(1)" }, products[1]] }));
  const pack = calculateScope({ mode: "standard", currency: "USD", products, packageId: "listing-image-pack",
    version: 1, packageProductId: "bottle", addOns: [{ ...line, productId: "refill" }] });
  assert.deepEqual(pack.lines.map(item => item.productId), ["bottle", "bottle", "refill"]);
});
