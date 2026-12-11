const mongoose = require("mongoose");
const Artisan = require("../models/Artisan");
const CorporateOrder = require("../models/CorporateOrder");
const ProductionTask = require("../models/ProductionTask");
const ProductBatch = require("../models/ProductBatch");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

async function batchScope(user) {
  if (user.role === "CLUSTER_MANAGER") {
    if (!user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    return { cluster: user.cluster };
  }
  if (user.role === "ARTISAN") {
    const artisan = await Artisan.findOne({ user: user._id }).select("_id");
    return { artisan: artisan ? artisan._id : new mongoose.Types.ObjectId() };
  }
  if (user.role === "QUALITY_INSPECTOR" && user.cluster) return { cluster: user.cluster };
  if (user.role === "CORPORATE_BUYER") {
    const orders = await CorporateOrder.find({ buyer: user._id }).select("_id");
    return { order: { $in: orders.map((order) => order._id) } };
  }
  return {};
}

const listBatches = asyncHandler(async (req, res) => {
  const query = await batchScope(req.user);
  if (req.query.status) query.status = req.query.status;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const [items, total] = await Promise.all([
    ProductBatch.find(query).populate("order product artisan cluster", "orderNumber name sku region")
      .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    ProductBatch.countDocuments(query),
  ]);
  res.json({
    success: true,
    message: "Product batches retrieved successfully.",
    data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
  });
});

const traceBatch = asyncHandler(async (req, res) => {
  const batch = await ProductBatch.findOne({
    batchNumber: req.params.batchNumber.toUpperCase(),
    ...await batchScope(req.user),
  }).populate("order product artisan cluster", "orderNumber name sku region")
    .populate({ path: "task", select: "quantity completedQuantity status dueDate" });
  if (!batch) throw new AppError("Product batch not found.", 404);
  const inspection = await require("../models/QualityInspection").findOne({ batch: batch._id });
  res.json({
    success: true,
    message: "Batch trace retrieved successfully.",
    data: { batch, inspection },
  });
});

const createBatch = asyncHandler(async (req, res) => {
  const { order: orderId, task: taskId, quantity, batchNumber } = req.body || {};
  if (!orderId) {
    throw new AppError("order is required to create a production batch.", 400);
  }
  const order = await CorporateOrder.findById(orderId);
  if (!order) {
    throw new AppError("Corporate order not found.", 404);
  }
  if (req.user.role === "CLUSTER_MANAGER" && String(order.cluster) !== String(req.user.cluster)) {
    throw new AppError("You may only create batches for orders in your assigned cluster.", 403);
  }
  const taskQuery = taskId ? { _id: taskId, order: order._id } : { order: order._id };
  const task = await ProductionTask.findOne(taskQuery).sort({ createdAt: -1 });
  if (!task) {
    throw new AppError("No production task found for this order. Create a production task first.", 400);
  }
  const resolvedQuantity = Number(quantity ?? (task.completedQuantity > 0 ? task.completedQuantity : task.quantity));
  if (!Number.isFinite(resolvedQuantity) || resolvedQuantity < 1) {
    throw new AppError("quantity must be at least 1.", 400);
  }
  const resolvedBatchNumber = (batchNumber && String(batchNumber).trim().toUpperCase())
    || `BT-${Date.now().toString(36).toUpperCase()}`;

  const batch = await ProductBatch.create({
    batchNumber: resolvedBatchNumber,
    order: order._id,
    task: task._id,
    product: task.product,
    artisan: task.artisan,
    cluster: task.cluster,
    quantity: resolvedQuantity,
    status: "AWAITING_QUALITY",
    producedAt: new Date(),
  });
  res.status(201).json({
    success: true,
    message: "Production batch created successfully.",
    data: { batch },
  });
});

module.exports = { createBatch, listBatches, traceBatch };
