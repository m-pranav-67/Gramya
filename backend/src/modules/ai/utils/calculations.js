/**
 * Safe financial and quantity calculation helpers.
 * Uses integer minor currency units (paise: 1 INR = 100 paise)
 * to prevent floating-point arithmetic errors.
 */

function toPaise(amountInRupees) {
  const numeric = Number(amountInRupees);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return 0;
  }
  return Math.round(numeric * 100);
}

function toRupees(amountInPaise) {
  const numeric = Number(amountInPaise);
  if (!Number.isFinite(numeric)) {
    return 0;
  }
  return Math.round(numeric) / 100;
}

function roundQuantity(value, decimals = 4) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 0;
  }
  const factor = Math.pow(10, decimals);
  return Math.round(numeric * factor) / factor;
}

function roundPercentage(value, decimals = 2) {
  return roundQuantity(value, decimals);
}

/**
 * Required Material = Order Quantity * Material per Unit * (1 + Wastage Percentage / 100)
 */
function calculateRequiredMaterial(orderQuantity, materialPerUnit, wastagePercentage = 0) {
  const qty = Number(orderQuantity);
  const perUnit = Number(materialPerUnit);
  const wastage = Number(wastagePercentage) || 0;

  if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(perUnit) || perUnit < 0) {
    return 0;
  }

  const raw = qty * perUnit * (1 + wastage / 100);
  return roundQuantity(raw, 4);
}

module.exports = {
  toPaise,
  toRupees,
  roundQuantity,
  roundPercentage,
  calculateRequiredMaterial,
};
