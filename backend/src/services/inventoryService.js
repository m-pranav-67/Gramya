const BillOfMaterials = require("../models/BillOfMaterials");
const Inventory = require("../models/Inventory");
const Product = require("../models/Product");
const AppError = require("../utils/AppError");
const { calculateMaterialNeeds } = require("./businessCalculations");

async function calculateRequirements({ productId, quantity, clusterId }) {
  if (!productId || !clusterId || !Number.isInteger(quantity) || quantity < 1) {
    throw new AppError("productId, clusterId, and a positive integer quantity are required.", 400);
  }
  const [product, bom] = await Promise.all([
    Product.findById(productId),
    BillOfMaterials.findOne({ product: productId }),
  ]);
  if (!product) throw new AppError("Product not found.", 404);
  if (!bom) throw new AppError("A bill of materials is not configured for this product.", 422);

  const requirements = calculateMaterialNeeds(bom.items, quantity);
  const inventory = await Inventory.find({
    cluster: clusterId,
    materialName: { $in: requirements.map((item) => item.materialName) },
  });
  const byName = new Map(inventory.map((item) => [item.materialName.toLowerCase(), item]));
  const materials = requirements.map((required) => {
    const stock = byName.get(required.materialName.toLowerCase());
    const available = stock ? Math.max(0, stock.onHand - stock.reserved) : 0;
    const shortage = Math.max(0, required.quantityRequired - available);
    return {
      ...required,
      available,
      shortage,
      unit: required.unit,
      isSufficient: shortage === 0,
    };
  });

  return {
    product: { id: product.id, name: product.name },
    quantity,
    clusterId,
    materials,
    feasible: materials.every((item) => item.isSufficient),
  };
}

module.exports = { calculateRequirements };
