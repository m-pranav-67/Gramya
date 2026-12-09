const BOM = require('../../../models/BOM');
const BillOfMaterials = require('../../../models/BillOfMaterials');
const Product = require('../../../models/Product');
const Material = require('../../../models/Material');
const Inventory = require('../../../models/Inventory');
const {
  calculateRequiredMaterial,
  roundQuantity,
  toPaise,
  toRupees,
} = require('../utils/calculations');

/**
 * Dynamically calculates Bill of Materials (BOM) requirements for a product order.
 * Does NOT modify inventory records.
 */
async function calculateBOM({ productId, orderQuantity, materials: overrideMaterials }, deps = {}) {
  const BomModel = deps.BOM || BOM;
  const MaterialModel = deps.Material || Material;
  const InventoryModel = deps.Inventory || Inventory;

  let bomItems = overrideMaterials;

  if (!bomItems) {
    const bomDoc = await BomModel.findOne({ productId }).lean();
    if (bomDoc && Array.isArray(bomDoc.items) && bomDoc.items.length > 0) {
      bomItems = bomDoc.items;
    } else {
      const ProductModel = deps.Product || Product;
      const ErpBomModel = deps.BillOfMaterials || BillOfMaterials;
      const prod = await ProductModel.findOne({ $or: [{ productId }, { sku: productId }] }).lean();
      const erpBom = prod ? await ErpBomModel.findOne({ product: prod._id }).lean() : null;
      if (!erpBom || !Array.isArray(erpBom.items) || erpBom.items.length === 0) {
        const err = new Error(`No BOM found for productId: ${productId}`);
        err.statusCode = 404;
        throw err;
      }
      bomItems = erpBom.items.map((item) => ({
        materialId: item.materialName,
        materialName: item.materialName,
        quantityPerUnit: item.quantityPerUnit,
        unit: item.unit,
        unitCost: item.unitCost,
        wastagePercentage: 0,
      }));
    }
  }

  const materialIds = bomItems.map((item) => item.materialId);

  const [materialDocs, inventoryDocs] = await Promise.all([
    deps.materialDocs
      ? Promise.resolve(deps.materialDocs)
      : MaterialModel.find({ materialId: { $in: materialIds } }).lean(),
    deps.inventoryDocs
      ? Promise.resolve(deps.inventoryDocs)
      : InventoryModel.find({
          $or: [{ materialId: { $in: materialIds } }, { materialName: { $in: materialIds } }],
        }).lean(),
  ]);

  const materialMap = new Map(materialDocs.map((m) => [m.materialId, m]));
  const inventoryMap = new Map(inventoryDocs.map((inv) => [inv.materialId || inv.materialName, inv]));

  let totalEstimatedMaterialCostPaise = 0;

  const breakdown = bomItems.map((item) => {
    const mat = materialMap.get(item.materialId) || {};
    const inv = inventoryMap.get(item.materialId);

    const wastagePercentage = item.wastagePercentage ?? 0;
    const requiredQuantity = calculateRequiredMaterial(
      orderQuantity,
      item.quantityPerUnit,
      wastagePercentage
    );

    const availableInventory = inv ? Math.max(0, Number(inv.availableQuantity) || 0) : 0;
    const shortage = roundQuantity(Math.max(0, requiredQuantity - availableInventory), 4);
    const additionalProcurementQuantity = shortage;

    const unitCost = item.unitCost !== undefined ? Number(item.unitCost) : Number(mat.unitCost) || 0;
    const unitCostPaise = toPaise(unitCost);
    const estimatedMaterialCostPaise = Math.round(requiredQuantity * unitCostPaise);
    totalEstimatedMaterialCostPaise += estimatedMaterialCostPaise;

    return {
      materialId: item.materialId,
      materialName: item.materialName || mat.name || item.materialId,
      unit: mat.unit || item.unit || 'unit',
      isPackaging: Boolean(item.isPackaging),
      quantityPerUnit: item.quantityPerUnit,
      wastagePercentage,
      requiredQuantity,
      availableInventory,
      materialShortage: shortage,
      additionalProcurementQuantity,
      unitCost: toRupees(unitCostPaise),
      estimatedMaterialCost: toRupees(estimatedMaterialCostPaise),
      missingInventoryRecord: !inv,
      leadTimeDays: mat.leadTimeDays ?? 3,
      reorderLevel: mat.reorderLevel ?? 0,
    };
  });

  return {
    productId,
    orderQuantity,
    materials: breakdown,
    totalEstimatedMaterialCost: toRupees(totalEstimatedMaterialCostPaise),
  };
}

module.exports = {
  calculateBOM,
};
