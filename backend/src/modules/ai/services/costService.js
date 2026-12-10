const Product = require('../../../models/Product');
const { calculateBOM } = require('./bomService');
const { toPaise, toRupees, roundPercentage } = require('../utils/calculations');

/**
 * Calculates production cost, revenue, gross profit, and profit margin
 * using integer minor currency units (paise).
 */
async function calculateProductionCost(
  {
    productId,
    orderQuantity,
    sellingPricePerUnit,
    labourCostPerUnit,
    packagingCostPerUnit,
    otherExpenses = 0,
    rawMaterialCostOverride,
    materials,
  },
  deps = {}
) {
  const ProductModel = deps.Product || Product;

  let productDoc = deps.productDoc || null;
  if (!productDoc && productId && !deps.skipProductLookup) {
    productDoc = await ProductModel.findOne({ productId }).lean();
  }

  let rawMaterialCostPaise = 0;
  let packagingFromBomPaise = 0;

  if (rawMaterialCostOverride !== undefined) {
    rawMaterialCostPaise = toPaise(rawMaterialCostOverride);
  } else if (productId || materials) {
    const bom = await calculateBOM({ productId: productId || 'CUSTOM', orderQuantity, materials }, deps);
    for (const item of bom.materials) {
      const itemCostPaise = toPaise(item.estimatedMaterialCost);
      if (item.isPackaging) {
        packagingFromBomPaise += itemCostPaise;
      } else {
        rawMaterialCostPaise += itemCostPaise;
      }
    }
  }

  const effectiveLabourPerUnit =
    labourCostPerUnit !== undefined
      ? labourCostPerUnit
      : productDoc?.labourCostPerUnit ?? 0;

  const effectivePackagingPerUnit =
    packagingCostPerUnit !== undefined
      ? packagingCostPerUnit
      : productDoc?.packagingCostPerUnit ?? 0;

  const effectiveOtherPerUnit = productDoc?.otherExpensesPerUnit ?? 0;

  const effectiveSellingPrice =
    sellingPricePerUnit !== undefined
      ? sellingPricePerUnit
      : productDoc?.unitSellingPrice ?? 0;

  const labourCostPaise = Math.round(orderQuantity * toPaise(effectiveLabourPerUnit));
  const packagingCostPaise =
    packagingFromBomPaise + Math.round(orderQuantity * toPaise(effectivePackagingPerUnit));
  const otherExpensesPaise =
    toPaise(otherExpenses) + Math.round(orderQuantity * toPaise(effectiveOtherPerUnit));

  const totalProductionCostPaise =
    rawMaterialCostPaise + labourCostPaise + packagingCostPaise + otherExpensesPaise;

  const sellingPricePaise = toPaise(effectiveSellingPrice);
  const totalRevenuePaise = Math.round(orderQuantity * sellingPricePaise);
  const grossProfitPaise = totalRevenuePaise - totalProductionCostPaise;

  const grossProfitMarginPercentage =
    totalRevenuePaise > 0
      ? roundPercentage((grossProfitPaise / totalRevenuePaise) * 100, 2)
      : 0;

  return {
    productId: productId || null,
    orderQuantity,
    currency: 'INR',
    rawMaterialCost: toRupees(rawMaterialCostPaise),
    artisanLabourCost: toRupees(labourCostPaise),
    packagingCost: toRupees(packagingCostPaise),
    otherProductionExpenses: toRupees(otherExpensesPaise),
    totalEstimatedProductionCost: toRupees(totalProductionCostPaise),
    sellingPricePerUnit: toRupees(sellingPricePaise),
    totalRevenue: toRupees(totalRevenuePaise),
    grossProfit: toRupees(grossProfitPaise),
    grossProfitMarginPercentage,
  };
}

module.exports = {
  calculateProductionCost,
};
