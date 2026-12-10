const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { calculateRequirements } = require("../services/inventoryService");

const getRequirements = asyncHandler(async (req, res) => {
  const clusterId = req.user.role === "CLUSTER_MANAGER" ? req.user.cluster : req.query.clusterId;
  if (!clusterId) throw new AppError("clusterId is required.", 400);

  const result = await calculateRequirements({
    productId: req.query.productId,
    quantity: Number(req.query.quantity),
    clusterId,
  });
  res.json({ success: true, message: "Material requirements calculated successfully.", data: result });
});

module.exports = { getRequirements };
