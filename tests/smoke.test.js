const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const Costing = require("../costing.js");

test("converts weight units to grams", () => {
  assert.equal(Costing.toBaseQuantity(1, "kg").quantity, 1000);
  assert.equal(Math.round(Costing.toBaseQuantity(1, "lb").quantity), 454);
});

test("converts volume units to ml", () => {
  assert.equal(Costing.toBaseQuantity(1, "l").quantity, 1000);
  assert.equal(Costing.toBaseQuantity(1, "cup").quantity, 240);
});

test("converts count units", () => {
  assert.deepEqual(Costing.toBaseQuantity(3, "each"), { type: "count", quantity: 3, unit: "each" });
});

test("rejects unsupported units", () => {
  assert.throws(() => Costing.toBaseQuantity(1, "stone"), /Unsupported/);
});

test("calculates unit cost", () => {
  const value = Costing.unitCost({ name: "Flour", purchaseQty: 2, purchaseUnit: "kg", purchaseCost: 4 }, false);
  assert.equal(value.costPerBase, 0.002);
});

test("calculates ingredient cost with waste", () => {
  const cost = Costing.ingredientCost({ name: "Berry", purchaseQty: 1, purchaseUnit: "kg", purchaseCost: 10, wastePct: 20, recipeQty: 100, recipeUnit: "g" }, false);
  assert.equal(cost.totalCost, 1.25);
});

test("uses substitute cost when requested", () => {
  const cost = Costing.ingredientCost({ name: "Butter", purchaseQty: 1, purchaseUnit: "kg", purchaseCost: 10, substituteCost: 8, wastePct: 0, recipeQty: 100, recipeUnit: "g" }, true);
  assert.equal(cost.totalCost, 0.8);
  assert.equal(cost.substituteUsed, true);
});

test("rejects incompatible units", () => {
  assert.throws(() => Costing.ingredientCost({ name: "Milk", purchaseQty: 1, purchaseUnit: "l", purchaseCost: 2, recipeQty: 100, recipeUnit: "g" }), /incompatible/);
});

test("costRecipe totals per serving and margin", () => {
  const result = Costing.costRecipe({
    currency: "USD",
    servings: 10,
    sellingPrice: 5,
    ingredients: [{ name: "Flour", purchaseQty: 1, purchaseUnit: "kg", purchaseCost: 10, wastePct: 0, recipeQty: 500, recipeUnit: "g" }]
  });
  assert.equal(result.totalCost, 5);
  assert.equal(result.costPerServing, 0.5);
  assert.equal(result.grossMarginPct, 90);
});

test("shoppingList scales by batches and waste", () => {
  const list = Costing.shoppingList({ ingredients: [{ name: "Berry", purchaseQty: 1, purchaseUnit: "kg", purchaseCost: 10, wastePct: 20, recipeQty: 100, recipeUnit: "g" }] }, 2);
  assert.equal(list[0].quantity, 250);
});

test("normalizes state defaults", () => {
  const state = Costing.normalizeState({});
  assert.equal(state.currency, "USD");
  assert.equal(state.ingredients.length, 0);
});

test("exportJson and importJson round trip", () => {
  const state = Costing.normalizeState(Costing.DEFAULT_STATE);
  const imported = Costing.importJson(Costing.exportJson(state));
  assert.equal(imported.ingredients.length, state.ingredients.length);
});

test("importJson rejects bad JSON", () => {
  assert.throws(() => Costing.importJson("{nope"), /parse/);
});

test("exportCsv includes header and escaped names", () => {
  const csv = Costing.exportCsv({ ingredients: [{ name: "Salt, fine", purchaseQty: 1, purchaseUnit: "kg", purchaseCost: 1, recipeQty: 10, recipeUnit: "g" }] });
  assert.match(csv, /"Salt, fine"/);
  assert.match(csv, /^name,purchase_qty/m);
});

test("parseCsvLine handles quoted values", () => {
  assert.deepEqual(Costing.parseCsvLine('"Salt, fine",1'), ["Salt, fine", "1"]);
});

test("importCsv creates ingredients", () => {
  const csv = "name,purchase_qty,purchase_unit,purchase_cost,waste_pct,recipe_qty,recipe_unit,substitute_cost\nFlour,5,kg,6.5,2,600,g,0\n";
  const state = Costing.importCsv(csv, { currency: "USD", servings: 8, sellingPrice: 9 });
  assert.equal(state.ingredients[0].name, "Flour");
  assert.equal(state.ingredients[0].recipeQty, 600);
});

test("waste percentage is clamped", () => {
  const state = Costing.normalizeState({ ingredients: [{ name: "X", wastePct: 150 }] });
  assert.equal(state.ingredients[0].wastePct, 95);
});

test("manifest is installable", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "manifest.webmanifest"), "utf8"));
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.icons.length >= 2);
});

test("service worker has install activate fetch", () => {
  const sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");
  assert.match(sw, /addEventListener\("install"/);
  assert.match(sw, /addEventListener\("activate"/);
  assert.match(sw, /addEventListener\("fetch"/);
  assert.match(sw, /CACHE_NAME/);
});

test("HTML wires app shell scripts", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.match(html, /manifest\.webmanifest/);
  assert.match(html, /costing\.js/);
  assert.match(html, /app\.js/);
});

test("default recipe computes positive cost", () => {
  const result = Costing.costRecipe(Costing.DEFAULT_STATE);
  assert.ok(result.totalCost > 0);
  assert.ok(result.grossMarginPct > 0);
});
