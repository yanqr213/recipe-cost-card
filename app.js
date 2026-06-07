const STORAGE_KEY = "recipe-cost-card-state-v1";
let state = loadState();
let deferredPrompt = null;

const q = (selector) => document.querySelector(selector);

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? RecipeCosting.importJson(raw) : RecipeCosting.normalizeState(RecipeCosting.DEFAULT_STATE);
  } catch (error) {
    console.warn("Using default recipe after load failure.", error);
    return RecipeCosting.normalizeState(RecipeCosting.DEFAULT_STATE);
  }
}

function saveState() {
  syncStateFromDom();
  localStorage.setItem(STORAGE_KEY, RecipeCosting.exportJson(state));
  render();
  setStatus("Saved locally.");
}

function setStatus(text) {
  q("#status").textContent = text;
  clearTimeout(setStatus.timer);
  setStatus.timer = setTimeout(() => {
    q("#status").textContent = "Saved locally in this browser.";
  }, 3000);
}

function render() {
  q("#currency").value = state.currency;
  q("#servings").value = state.servings;
  q("#selling-price").value = state.sellingPrice;
  renderRows();
  renderSummary();
}

function renderRows() {
  q("#ingredient-rows").innerHTML = state.ingredients.map((item, index) => `
    <tr data-index="${index}">
      <td><input data-field="name" value="${escapeHtml(item.name)}"></td>
      <td><input data-field="purchaseQty" type="number" min="0" step="0.01" value="${item.purchaseQty}"></td>
      <td><input data-field="purchaseUnit" value="${escapeHtml(item.purchaseUnit)}"></td>
      <td><input data-field="purchaseCost" type="number" min="0" step="0.01" value="${item.purchaseCost}"></td>
      <td><input data-field="wastePct" type="number" min="0" max="95" step="0.1" value="${item.wastePct}"></td>
      <td><input data-field="recipeQty" type="number" min="0" step="0.01" value="${item.recipeQty}"></td>
      <td><input data-field="recipeUnit" value="${escapeHtml(item.recipeUnit)}"></td>
      <td><input data-field="substituteCost" type="number" min="0" step="0.01" value="${item.substituteCost}"></td>
      <td><button type="button" data-action="delete">Remove</button></td>
    </tr>
  `).join("");
}

function renderSummary() {
  syncStateFromDom();
  let result;
  try {
    result = RecipeCosting.costRecipe(state, q("#substitute-toggle").checked);
  } catch (error) {
    setStatus(error.message);
    return;
  }
  q("#total-cost").textContent = money(result.totalCost);
  q("#cost-serving").textContent = money(result.costPerServing);
  q("#profit-serving").textContent = money(result.grossProfitPerServing);
  q("#margin").textContent = `${result.grossMarginPct}%`;
  q("#cost-list").innerHTML = result.ingredients.map((item) => `<li><strong>${escapeHtml(item.name)}</strong><span>${money(item.totalCost)} / ${item.effectiveBaseQty}${item.baseUnit}${item.substituteUsed ? " substitute" : ""}</span></li>`).join("");
  const list = RecipeCosting.shoppingList(state, q("#batches").value);
  q("#shopping-list").innerHTML = list.map((item) => `<li><strong>${escapeHtml(item.name)}</strong><span>${item.quantity}${item.unit} for ${item.batches} batch(es)</span></li>`).join("");
  q("#print-summary").textContent = `Cost per serving ${money(result.costPerServing)}. Gross margin ${result.grossMarginPct}%.`;
  q("#print-ingredients").innerHTML = result.ingredients.map((item) => `<li>${escapeHtml(item.name)}: ${money(item.totalCost)}</li>`).join("");
}

function syncStateFromDom() {
  state.currency = q("#currency").value || "USD";
  state.servings = Math.max(1, Number(q("#servings").value) || 1);
  state.sellingPrice = Math.max(0, Number(q("#selling-price").value) || 0);
  const rows = Array.from(document.querySelectorAll("#ingredient-rows tr"));
  if (rows.length) {
    state.ingredients = rows.map((row) => {
      const item = {};
      row.querySelectorAll("input[data-field]").forEach((input) => {
        item[input.dataset.field] = input.value;
      });
      return RecipeCosting.normalizeState({ ingredients: [item] }).ingredients[0];
    });
  }
}

function money(value) {
  return `${state.currency} ${Number(value).toFixed(2)}`;
}

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;" }[char]));
}

q("#ingredient-rows").addEventListener("input", renderSummary);
q("#ingredient-rows").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action='delete']");
  if (!button) return;
  const row = button.closest("tr");
  state.ingredients.splice(Number(row.dataset.index), 1);
  render();
});

["#currency", "#servings", "#selling-price", "#batches", "#substitute-toggle"].forEach((selector) => {
  q(selector).addEventListener("input", renderSummary);
  q(selector).addEventListener("change", renderSummary);
});

q("#add-row").addEventListener("click", () => {
  syncStateFromDom();
  state.ingredients.push({ name: "New ingredient", purchaseQty: 1, purchaseUnit: "kg", purchaseCost: 0, wastePct: 0, recipeQty: 100, recipeUnit: "g", substituteCost: 0 });
  render();
});

q("#save").addEventListener("click", saveState);
q("#clear").addEventListener("click", () => {
  if (!confirm("Clear saved recipe cost card?")) return;
  state = RecipeCosting.normalizeState(RecipeCosting.DEFAULT_STATE);
  localStorage.removeItem(STORAGE_KEY);
  render();
});
q("#print-button").addEventListener("click", () => window.print());
q("#export-json").addEventListener("click", () => {
  syncStateFromDom();
  download("recipe-cost-card.json", RecipeCosting.exportJson(state), "application/json");
});
q("#export-csv").addEventListener("click", () => {
  syncStateFromDom();
  download("recipe-cost-card.csv", RecipeCosting.exportCsv(state), "text/csv");
});
q("#import-json").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    state = RecipeCosting.importJson(await file.text());
    render();
    saveState();
  } catch (error) {
    setStatus(error.message);
  } finally {
    event.target.value = "";
  }
});
q("#import-csv").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    state = RecipeCosting.importCsv(await file.text(), state);
    render();
    saveState();
  } catch (error) {
    setStatus(error.message);
  } finally {
    event.target.value = "";
  }
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  q("#install-button").hidden = false;
});
q("#install-button").addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  q("#install-button").hidden = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => console.warn("Service worker registration failed.", error));
  });
}

render();
