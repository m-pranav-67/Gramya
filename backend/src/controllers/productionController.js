const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Artisan = require("../models/Artisan");
const ArtisanEarning = require("../models/ArtisanEarning");
const CorporateOrder = require("../models/CorporateOrder");
const ProductionTask = require("../models/ProductionTask");
const ProductBatch = require("../models/ProductBatch");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

async function taskScope(user) {
  if (user.role === "CLUSTER_MANAGER") {
    if (!user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    return { cluster: user.cluster };
  }
  if (user.role === "ARTISAN") {
    const artisan = await Artisan.findOne({ user: user._id }).select("_id");
    return { artisan: artisan ? artisan._id : new mongoose.Types.ObjectId() };
  }
  return {};
}

const listTasks = asyncHandler(async (req, res) => {
  const query = await taskScope(req.user);
  if (req.query.status) query.status = req.query.status;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const [items, total] = await Promise.all([
    ProductionTask.find(query).populate("order product artisan", "orderNumber name sku").sort({ createdAt: -1 })
      .skip((page - 1) * limit).limit(limit),
    ProductionTask.countDocuments(query),
  ]);
  res.json({
    success: true,
    message: "Production tasks retrieved successfully.",
    data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
  });
});

const createTask = asyncHandler(async (req, res) => {
  const { order: orderId, product, artisan: artisanId, quantity, pieceRate, dueDate } = req.body || {};
  if (!orderId || !product || !artisanId || !Number.isInteger(quantity) || quantity < 1
      || !Number.isFinite(pieceRate) || pieceRate < 0 || !dueDate) {
    throw new AppError("Order, product, artisan, positive quantity, pieceRate, and dueDate are required.", 400);
  }

  const session = await mongoose.startSession();
  let task;
  try {
    await session.withTransaction(async () => {
      const orderQuery = { _id: orderId };
      if (req.user.role === "CLUSTER_MANAGER") {
        if (!req.user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
        orderQuery.cluster = req.user.cluster;
      }
      const order = await CorporateOrder.findOne(orderQuery).session(session);
      if (!order) throw new AppError("Order not found.", 404);
      if (!order.allocationApprovedAt || !order.cluster) {
        throw new AppError("Order allocation must be approved before creating production tasks.", 409);
      }
      const artisan = await Artisan.findById(artisanId).session(session);
      if (!artisan || artisan.status !== "ACTIVE" || String(artisan.cluster) !== String(order.cluster)) {
        throw new AppError("An active artisan from the order cluster is required.", 400);
      }
      const orderLine = order.lineItems.find((line) => String(line.product) === String(product));
      if (!orderLine) throw new AppError("Product is not part of this order.", 400);
      const allocation = order.allocatedQuantities.find((item) => String(item.product) === String(product));
      const alreadyAllocated = allocation ? allocation.quantity : 0;
      if (alreadyAllocated + quantity > orderLine.quantity) {
        throw new AppError("Task quantity exceeds the order quantity still available for allocation.", 409);
      }
      if (allocation) allocation.quantity += quantity;
      else order.allocatedQuantities.push({ product, quantity });
      await order.save({ session });

      [task] = await ProductionTask.create([{
        order: order._id,
        product,
        artisan: artisan._id,
        cluster: order.cluster,
        quantity,
        pieceRate,
        dueDate,
        status: "PENDING_APPROVAL",
        createdBy: req.user._id,
      }], { session });
    });
  } finally {
    await session.endSession();
  }
  res.status(201).json({
    success: true,
    message: "Production task submitted for approval.",
    data: { task },
  });
});

const approveTask = asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  let task;
  try {
    await session.withTransaction(async () => {
      const query = { _id: req.params.id, status: "PENDING_APPROVAL" };
      if (req.user.role === "CLUSTER_MANAGER") {
        if (!req.user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
        query.cluster = req.user.cluster;
      }
      task = await ProductionTask.findOne(query).session(session);
      if (!task) throw new AppError("Pending production task not found or already approved.", 409);
      if (String(task.createdBy) === String(req.user._id)) {
        throw new AppError("The task creator cannot approve their own allocation.", 403);
      }
      task.status = "ACTIVE";
      task.approvedBy = req.user._id;
      task.approvedAt = new Date();
      task.reviewedBy = req.user._id;
      task.reviewedAt = task.approvedAt;
      await task.save({ session });

      const order = await CorporateOrder.findOneAndUpdate(
        { _id: task.order, status: { $in: ["PLANNING", "IN_PRODUCTION"] } },
        { $set: { status: "IN_PRODUCTION" } },
        { new: true, session },
      );
      if (!order) throw new AppError("Order is no longer available for production.", 409);
    });
  } finally {
    await session.endSession();
  }
  res.json({ success: true, message: "Production task approved and activated.", data: { task } });
});

const rejectTask = asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  let task;
  try {
    await session.withTransaction(async () => {
      const query = { _id: req.params.id, status: "PENDING_APPROVAL" };
      if (req.user.role === "CLUSTER_MANAGER") {
        if (!req.user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
        query.cluster = req.user.cluster;
      }
      task = await ProductionTask.findOne(query).session(session);
      if (!task) throw new AppError("Pending production task not found or already reviewed.", 409);
      if (String(task.createdBy) === String(req.user._id)) {
        throw new AppError("The task creator cannot reject their own allocation.", 403);
      }
      const order = await CorporateOrder.findById(task.order).session(session);
      const allocationIndex = order.allocatedQuantities.findIndex(
        (item) => String(item.product) === String(task.product),
      );
      if (allocationIndex < 0 || order.allocatedQuantities[allocationIndex].quantity < task.quantity) {
        throw new AppError("The order allocation record is inconsistent.", 409);
      }
      order.allocatedQuantities[allocationIndex].quantity -= task.quantity;
      if (order.allocatedQuantities[allocationIndex].quantity === 0) {
        order.allocatedQuantities.splice(allocationIndex, 1);
      }
      await order.save({ session });

      task.status = "REJECTED";
      task.reviewedBy = req.user._id;
      task.reviewedAt = new Date();
      task.reviewNote = (req.body || {}).note || "";
      await task.save({ session });
    });
  } finally {
    await session.endSession();
  }
  res.json({ success: true, message: "Production allocation rejected.", data: { task } });
});

const recordProgress = asyncHandler(async (req, res) => {
  const units = Number((req.body || {}).units);
  if (!Number.isInteger(units) || units < 1) throw new AppError("units must be a positive integer.", 400);

  const session = await mongoose.startSession();
  let task;
  let earning;
  let batch;
  try {
    await session.withTransaction(async () => {
      const updatedTask = await ProductionTask.findById(req.params.id).session(session);
      if (!updatedTask) throw new AppError("Production task not found.", 404);
      if (req.user.role === "CLUSTER_MANAGER" && String(req.user.cluster) !== String(updatedTask.cluster)) {
        throw new AppError("You may only update tasks in your assigned cluster.", 403);
      }
      if (req.user.role === "ARTISAN") {
        const artisan = await Artisan.findOne({ user: req.user._id }).session(session);
        if (!artisan || String(artisan._id) !== String(updatedTask.artisan)) {
          throw new AppError("You may only report progress on your own tasks.", 403);
        }
      }
      if (!["ACTIVE", "IN_PROGRESS"].includes(updatedTask.status)) {
        throw new AppError("Only active production tasks can receive progress updates.", 409);
      }
      if (updatedTask.completedQuantity + units > updatedTask.quantity) {
        throw new AppError("Reported units exceed the remaining task quantity.", 400);
      }
      updatedTask.completedQuantity += units;
      updatedTask.status = updatedTask.completedQuantity === updatedTask.quantity ? "COMPLETED" : "IN_PROGRESS";
      await updatedTask.save({ session });
      task = updatedTask;

      if (updatedTask.status === "COMPLETED") {
        [earning] = await ArtisanEarning.create([{
          task: updatedTask._id,
          artisan: updatedTask.artisan,
          cluster: updatedTask.cluster,
          units: updatedTask.completedQuantity,
          amount: updatedTask.completedQuantity * updatedTask.pieceRate,
        }], { session });
        [batch] = await ProductBatch.create([{
          batchNumber: `BT-${crypto.randomUUID().replace(/-/g, "").slice(0, 16).toUpperCase()}`,
          order: updatedTask.order,
          task: updatedTask._id,
          product: updatedTask.product,
          artisan: updatedTask.artisan,
          cluster: updatedTask.cluster,
          quantity: updatedTask.completedQuantity,
          status: "AWAITING_QUALITY",
        }], { session });

        const order = await CorporateOrder.findById(updatedTask.order).session(session);
        const fullyAllocated = order.lineItems.every((line) => {
          const allocation = order.allocatedQuantities.find(
            (item) => String(item.product) === String(line.product),
          );
          return allocation && allocation.quantity >= line.quantity;
        });
        const incompleteTask = await ProductionTask.exists({
          order: order._id,
          _id: { $ne: updatedTask._id },
          status: { $nin: ["COMPLETED", "CANCELLED"] },
        }).session(session);
        if (fullyAllocated && !incompleteTask) {
          order.status = "QUALITY_CHECK";
          await order.save({ session });
        }
      }
    });
  } finally {
    await session.endSession();
  }
  res.json({
    success: true,
    message: task.status === "COMPLETED" ? "Task completed and submitted for quality review." : "Production progress recorded.",
    data: { task, earning: earning || null, batch: batch || null },
  });
});

module.exports = { approveTask, createTask, listTasks, recordProgress, rejectTask };
