(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.RecipeCosting = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  const UNIT_TO_GRAMS = { g: 1, kg: 1000, oz: 28.3495, lb: 453.592 };
  const UNIT_TO_ML = { ml: 1, l: 1000, tsp: 4.92892, tbsp: 14.7868, cup: 240 };

  const DEFAULT_STATE = {
    currency: "USD",
    servings: 8,
    sellingPrice: 9.5,
    ingredients: [
      { name: "Flour", purchaseQty: 5, purchaseUnit: "kg", purchaseCost: 6.5, wastePct: 2, recipeQty: 600, recipeUnit: "g", substituteCost: 0 },
      { name: "Butter", purchaseQty: 1, purchaseUnit: "kg", purchaseCost: 9.2, wastePct: 0, recipeQty: 180, recipeUnit: "g", substituteCost: 7.8 },
      { name: "Berries", purchaseQty: 2, purchaseUnit: "kg", purchaseCost: 18, wastePct: 12, recipeQty: 450, recipeUnit: "g", substituteCost: 14 }
    ]
  };

  function normalizeUnit(unit) {
    return String(unit || "").trim().toLowerCase();
  }

  function toBaseQuantity(quantity, unit) {
    const number = Number(quantity);
    if (!Number.isFinite(number) || number < 0) throw new Error("Quantity must be a non-negative number.");
    const normalized = normalizeUnit(unit);
    if (Object.prototype.hasOwnProperty.call(UNIT_TO_GRAMS, normalized)) {
      return { type: "weight", quantity: number * UNIT_TO_GRAMS[normalized], unit: "g" };
    }
    if (Object.prototype.hasOwnProperty.call(UNIT_TO_ML, normalized)) {
      return { type: "volume", quantity: number * UNIT_TO_ML[normalized], unit: "ml" };
    }
    if (normalized === "each" || normalized === "ea" || normalized === "unit") {
      return { type: "count", quantity: number, unit: "each" };
    }
    throw new Error(`Unsupported unit: ${unit}`);
  }

  function unitCost(ingredient, useSubstitute) {
    const purchase = toBaseQuantity(ingredient.purchaseQty, ingredient.purchaseUnit);
    if (purchase.quantity <= 0) throw new Error(`${ingredient.name || "Ingredient"} purchase quantity must be greater than zero.`);
    const cost = useSubstitute && Number(ingredient.substituteCost) > 0 ? Number(ingredient.substituteCost) : Number(ingredient.purchaseCost);
    if (!Number.isFinite(cost) || cost < 0) throw new Error(`${ingredient.name || "Ingredient"} purchase cost must be non-negative.`);
    return { costPerBase: cost / purchase.quantity, type: purchase.type, baseUnit: purchase.unit };
  }

  function ingredientCost(ingredient, useSubstitute) {
    const purchase = unitCost(ingredient, useSubstitute);
    const recipe = toBaseQuantity(ingredient.recipeQty, ingredient.recipeUnit);
    if (recipe.type !== purchase.type) throw new Error(`${ingredient.name || "Ingredient"} purchase and recipe units are incompatible.`);
    const wasteMultiplier = 1 / (1 - clampPct(ingredient.wastePct) / 100);
    const effectiveQty = recipe.quantity * wasteMultiplier;
    const totalCost = effectiveQty * purchase.costPerBase;
    return {
      name: ingredient.name || "Unnamed",
      baseUnit: purchase.baseUnit,
      recipeBaseQty: round(recipe.quantity, 4),
      effectiveBaseQty: round(effectiveQty, 4),
      wastePct: clampPct(ingredient.wastePct),
      totalCost: round(totalCost, 4),
      costPerBase: round(purchase.costPerBase, 6),
      substituteUsed: Boolean(useSubstitute && Number(ingredient.substituteCost) > 0)
    };
  }

  function costRecipe(state, useSubstitute) {
    const ingredients = (state.ingredients || []).map((item) => ingredientCost(item, useSubstitute));
    const totalCost = ingredients.reduce((sum, item) => sum + item.totalCost, 0);
    const servings = Math.max(1, Number(state.servings) || 1);
    const sellingPrice = Math.max(0, Number(state.sellingPrice) || 0);
    const costPerServing = totalCost / servings;
    const margin = sellingPrice ? ((sellingPrice - costPerServing) / sellingPrice) * 100 : 0;
    return {
      currency: state.currency || "USD",
      servings,
      sellingPrice: round(sellingPrice, 2),
      ingredients,
      totalCost: round(totalCost, 4),
      costPerServing: round(costPerServing, 4),
      grossProfitPerServing: round(sellingPrice - costPerServing, 4),
      grossMarginPct: round(margin, 2)
    };
  }

  function shoppingList(state, batches) {
    const multiplier = Math.max(1, Number(batches) || 1);
    return (state.ingredients || []).map((ingredient) => {
      const recipe = toBaseQuantity(ingredient.recipeQty, ingredient.recipeUnit);
      const effectiveQty = recipe.quantity * multiplier / (1 - clampPct(ingredient.wastePct) / 100);
      return {
        name: ingredient.name || "Unnamed",
        quantity: round(effectiveQty, 2),
        unit: recipe.unit,
        batches: multiplier
      };
    });
  }

  function exportJson(state) {
    return JSON.stringify(normalizeState(state), null, 2);
  }

  function importJson(text) {
    let parsed;
    try {
      parsed = typeof text === "string" ? JSON.parse(text) : text;
    } catch (error) {
      throw new Error("Could not parse JSON.");
    }
    return normalizeState(parsed);
  }

  function exportCsv(state) {
    const rows = [["name", "purchase_qty", "purchase_unit", "purchase_cost", "waste_pct", "recipe_qty", "recipe_unit", "substitute_cost"]];
    normalizeState(state).ingredients.forEach((item) => {
      rows.push([item.name, item.purchaseQty, item.purchaseUnit, item.purchaseCost, item.wastePct, item.recipeQty, item.recipeUnit, item.substituteCost].map(csvCell));
    });
    return rows.map((row) => row.join(",")).join("\n") + "\n";
  }

  function importCsv(text, state) {
    const lines = String(text || "").trim().split(/\r?\n/).filter(Boolean);
    if (!lines.length) throw new Error("CSV is empty.");
    const headers = parseCsvLine(lines[0]).map((item) => item.trim());
    const ingredients = lines.slice(1).map((line) => {
      const values = parseCsvLine(line);
      const row = {};
      headers.forEach((header, index) => {
        row[header] = values[index] || "";
      });
      return normalizeIngredient({
        name: row.name,
        purchaseQty: row.purchase_qty,
        purchaseUnit: row.purchase_unit,
        purchaseCost: row.purchase_cost,
        wastePct: row.waste_pct,
        recipeQty: row.recipe_qty,
        recipeUnit: row.recipe_unit,
        substituteCost: row.substitute_cost
      });
    });
    return normalizeState(Object.assign({}, state || DEFAULT_STATE, { ingredients }));
  }

  function normalizeState(input) {
    const source = input && typeof input === "object" ? input : DEFAULT_STATE;
    return {
      currency: String(source.currency || "USD").slice(0, 8),
      servings: Math.max(1, Number(source.servings) || 1),
      sellingPrice: Math.max(0, Number(source.sellingPrice) || 0),
      ingredients: Array.isArray(source.ingredients) ? source.ingredients.map(normalizeIngredient) : []
    };
  }

  function normalizeIngredient(item) {
    return {
      name: String(item && item.name ? item.name : "Unnamed").slice(0, 80),
      purchaseQty: positiveNumber(item && item.purchaseQty, 1),
      purchaseUnit: normalizeUnit(item && item.purchaseUnit ? item.purchaseUnit : "kg"),
      purchaseCost: positiveNumber(item && item.purchaseCost, 0),
      wastePct: clampPct(item && item.wastePct),
      recipeQty: positiveNumber(item && item.recipeQty, 0),
      recipeUnit: normalizeUnit(item && item.recipeUnit ? item.recipeUnit : "g"),
      substituteCost: positiveNumber(item && item.substituteCost, 0)
    };
  }

  function positiveNumber(value, fallback) {
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : fallback;
  }

  function clampPct(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0;
    return Math.max(0, Math.min(95, number));
  }

  function csvCell(value) {
    const text = String(value == null ? "" : value);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function parseCsvLine(line) {
    const values = [];
    let current = "";
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      if (quoted && char === "\"" && line[index + 1] === "\"") {
        current += "\"";
        index += 1;
      } else if (char === "\"") {
        quoted = !quoted;
      } else if (char === "," && !quoted) {
        values.push(current);
        current = "";
      } else {
        current += char;
      }
    }
    values.push(current);
    return values;
  }

  function round(value, digits) {
    const factor = Math.pow(10, digits);
    return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
  }

  return {
    DEFAULT_STATE,
    UNIT_TO_GRAMS,
    UNIT_TO_ML,
    toBaseQuantity,
    unitCost,
    ingredientCost,
    costRecipe,
    shoppingList,
    exportJson,
    importJson,
    exportCsv,
    importCsv,
    normalizeState,
    parseCsvLine
  };
});
