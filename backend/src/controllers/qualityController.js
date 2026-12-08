const mongoose = require("mongoose");
const CorporateOrder = require("../models/CorporateOrder");
const ProductBatch = require("../models/ProductBatch");
const QualityInspection = require("../models/QualityInspection");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

function clusterScope(user) {
  if (["CLUSTER_MANAGER", "QUALITY_INSPECTOR"].includes(user.role) && user.cluster) {
    return { cluster: user.cluster };
  }
  if (user.role === "CLUSTER_MANAGER") throw new AppError("Your account is not assigned to a cluster.", 403);
  return {};
}

const listInspections = asyncHandler(async (req, res) => {
  const query = clusterScope(req.user);
  if (req.query.result) query.result = req.query.result;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const [items, total] = await Promise.all([
    QualityInspection.find(query).populate("batch inspector", "batchNumber name").sort({ createdAt: -1 })
      .skip((page - 1) * limit).limit(limit),
    QualityInspection.countDocuments(query),
  ]);
  res.json({
    success: true,
    message: "Quality inspections retrieved successfully.",
    data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
  });
});

const createInspection = asyncHandler(async (req, res) => {
  const { batch: batchId, checks, notes } = req.body || {};
  if (!batchId || !Array.isArray(checks) || checks.length === 0
      || checks.some((check) => !check.name || typeof check.passed !== "boolean")) {
    throw new AppError("batch and a non-empty list of named boolean checks are required.", 400);
  }
  const session = await mongoose.startSession();
  let inspection;
  try {
    await session.withTransaction(async () => {
      const batch = await ProductBatch.findById(batchId).session(session);
      if (!batch) throw new AppError("Product batch not found.", 404);
      if (req.user.cluster && String(req.user.cluster) !== String(batch.cluster)) {
        throw new AppError("You may only inspect batches in your assigned cluster.", 403);
      }
      if (batch.status !== "AWAITING_QUALITY") {
        throw new AppError("This batch is not awaiting quality inspection.", 409);
      }
      const passed = checks.every((check) => check.passed);
      [inspection] = await QualityInspection.create([{
        batch: batch._id,
        inspector: req.user._id,
        cluster: batch.cluster,
        result: passed ? "PASSED" : "FAILED",
        checks,
        notes,
        inspectedAt: new Date(),
      }], { session });
      batch.status = passed ? "APPROVED" : "REJECTED";
      await batch.save({ session });

      if (passed) {
        const order = await CorporateOrder.findById(batch.order).session(session);
        const approvedBatches = await ProductBatch.find({
          order: batch.order,
          status: { $in: ["APPROVED", "DISPATCHED"] },
        }).session(session);
        const totalsByProduct = new Map();
        for (const approvedBatch of approvedBatches) {
          const productId = String(approvedBatch.product);
          totalsByProduct.set(productId, (totalsByProduct.get(productId) || 0) + approvedBatch.quantity);
        }
        const fullOrderIsApproved = order.lineItems.every(
          (line) => (totalsByProduct.get(String(line.product)) || 0) >= line.quantity,
        );
        if (fullOrderIsApproved) {
          order.status = "READY_TO_SHIP";
          await order.save({ session });
        }
      }
    });
  } finally {
    await session.endSession();
  }
  res.status(201).json({
    success: true,
    message: inspection.result === "PASSED" ? "Batch passed quality inspection." : "Batch failed quality inspection.",
    data: { inspection },
  });
});

module.exports = { createInspection, listInspections };
