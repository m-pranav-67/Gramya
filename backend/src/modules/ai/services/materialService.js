const { calculateBOM } = require('./bomService');

/**
 * Analyzes material requirements against MongoDB Atlas inventory.
 * Identifies sufficient stock, low stock, shortages, procurement needs,
 * and materials that could delay production.
 * Read-only: never modifies inventory.
 */
async function analyzeMaterialRequirements(
  { productId, orderQuantity, deliveryDeadlineDays = 15, materials },
  deps = {}
) {
  const bomResult = await calculateBOM({ productId, orderQuantity, materials }, deps);

  const sufficientStock = [];
  const lowStock = [];
  const shortages = [];
  const procurementRequirements = [];
  const potentialDelayMaterials = [];

  for (const item of bomResult.materials) {
    const remainingAfterOrder = item.availableInventory - item.requiredQuantity;

    if (item.materialShortage > 0) {
      shortages.push({
        materialId: item.materialId,
        materialName: item.materialName,
        requiredQuantity: item.requiredQuantity,
        availableInventory: item.availableInventory,
        shortageQuantity: item.materialShortage,
        missingInventoryRecord: item.missingInventoryRecord,
      });

      procurementRequirements.push({
        materialId: item.materialId,
        materialName: item.materialName,
        quantityToProcure: item.additionalProcurementQuantity,
        unit: item.unit,
        estimatedProcurementCost: Number(
          (item.additionalProcurementQuantity * item.unitCost).toFixed(2)
        ),
        leadTimeDays: item.leadTimeDays,
      });

      if (item.leadTimeDays >= deliveryDeadlineDays || item.leadTimeDays > 5) {
        potentialDelayMaterials.push({
          materialId: item.materialId,
          materialName: item.materialName,
          leadTimeDays: item.leadTimeDays,
          shortageQuantity: item.materialShortage,
          reason: `Lead time (${item.leadTimeDays} days) may impact ${deliveryDeadlineDays}-day deadline.`,
        });
      }
    } else if (remainingAfterOrder <= item.reorderLevel) {
      lowStock.push({
        materialId: item.materialId,
        materialName: item.materialName,
        availableInventory: item.availableInventory,
        remainingAfterOrder: Number(remainingAfterOrder.toFixed(4)),
        reorderLevel: item.reorderLevel,
      });
    } else {
      sufficientStock.push({
        materialId: item.materialId,
        materialName: item.materialName,
        availableInventory: item.availableInventory,
        remainingAfterOrder: Number(remainingAfterOrder.toFixed(4)),
      });
    }
  }

  return {
    productId,
    orderQuantity,
    bomSummary: bomResult,
    sufficientStock,
    lowStock,
    shortages,
    procurementRequirements,
    potentialDelayMaterials,
    hasShortages: shortages.length > 0,
  };
}

module.exports = {
  analyzeMaterialRequirements,
};
