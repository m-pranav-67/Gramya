function calculateOrderTotals(lines) {
  const orderValue = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const estimatedCost = lines.reduce((sum, line) => sum + line.quantity * line.estimatedUnitCost, 0);
  return {
    orderValue,
    estimatedCost,
    estimatedMargin: orderValue - estimatedCost,
  };
}

function calculateMaterialNeeds(items, orderQuantity) {
  const requirements = new Map();
  for (const item of items) {
    const key = `${item.materialName.toLowerCase()}|${item.unit}`;
    const current = requirements.get(key) || {
      materialName: item.materialName,
      unit: item.unit,
      quantityRequired: 0,
    };
    current.quantityRequired += item.quantityPerUnit * orderQuantity;
    requirements.set(key, current);
  }
  return [...requirements.values()];
}

module.exports = { calculateMaterialNeeds, calculateOrderTotals };
