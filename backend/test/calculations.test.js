const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateMaterialNeeds, calculateOrderTotals } = require("../src/services/businessCalculations");

test("order totals calculate line value, costs, and estimated margin", () => {
  assert.deepEqual(calculateOrderTotals([
    { quantity: 3, unitPrice: 100, estimatedUnitCost: 60 },
    { quantity: 2, unitPrice: 50, estimatedUnitCost: 30 },
  ]), { orderValue: 400, estimatedCost: 240, estimatedMargin: 160 });
});

test("material requirements aggregate repeated BOM components", () => {
  assert.deepEqual(calculateMaterialNeeds([
    { materialName: "Palm strips", unit: "bundles", quantityPerUnit: 2 },
    { materialName: "Palm strips", unit: "bundles", quantityPerUnit: 1.5 },
  ], 4), [{
    materialName: "Palm strips",
    unit: "bundles",
    quantityRequired: 14,
  }]);
});
