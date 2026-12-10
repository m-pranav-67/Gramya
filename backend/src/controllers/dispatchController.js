const CorporateOrder = require("../models/CorporateOrder");
const Dispatch = require("../models/Dispatch");
const ProductBatch = require("../models/ProductBatch");
const mongoose = require("mongoose");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");

async function dispatchScope(user) {
  if (user.role === "CLUSTER_MANAGER") {
    if (!user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    return { cluster: user.cluster };
  }
  if (user.role === "CORPORATE_BUYER") {
    const orders = await CorporateOrder.find({ buyer: user._id }).select("_id");
    return { order: { $in: orders.map((order) => order._id) } };
  }
  return {};
}

const listDispatches = asyncHandler(async (req, res) => {
  const query = await dispatchScope(req.user);
  if (req.query.status) query.status = req.query.status;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const [items, total] = await Promise.all([
    Dispatch.find(query).populate("order batches cluster", "orderNumber batchNumber name region")
      .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Dispatch.countDocuments(query),
  ]);
  res.json({
    success: true,
    message: "Dispatches retrieved successfully.",
    data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
  });
});

const createDispatch = asyncHandler(async (req, res) => {
  const { dispatchNumber, order: orderId, batches, trackingReference, carrier, trackingNumber } = req.body || {};
  if (!dispatchNumber || !orderId || !Array.isArray(batches) || !batches.length
      || new Set(batches.map(String)).size !== batches.length) {
    throw new AppError("dispatchNumber, order, and unique batch IDs are required.", 400);
  }
  const orderQuery = { _id: orderId, status: "READY_TO_SHIP" };
  if (req.user.role === "CLUSTER_MANAGER") {
    if (!req.user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    orderQuery.cluster = req.user.cluster;
  }
  const order = await CorporateOrder.findOne(orderQuery);
  if (!order) throw new AppError("A ready-to-ship order in your assigned scope is required.", 409);
  const approvedBatches = await ProductBatch.find({ order: order._id, status: "APPROVED" }).select("_id");
  if (approvedBatches.length !== batches.length
      || approvedBatches.some((batch) => !batches.some((id) => String(id) === String(batch._id)))) {
    throw new AppError("Dispatch must include every approved batch for the order.", 400);
  }
  const dispatch = await Dispatch.create({
    dispatchNumber,
    order: order._id,
    batches: approvedBatches.map((batch) => batch._id),
    cluster: order.cluster,
    carrier,
    trackingNumber,
    trackingReference: trackingReference || trackingNumber,
    updatedBy: req.user._id,
  });
  res.status(201).json({ success: true, message: "Dispatch created.", data: { dispatch } });
});

const updateDispatchStatus = asyncHandler(async (req, res) => {
  const allowedNext = {
    READY: "PACKED",
    PACKED: "SHIPPED",
    SHIPPED: "DELIVERED",
  };
  const session = await mongoose.startSession();
  let dispatch;
  try {
    await session.withTransaction(async () => {
      dispatch = await Dispatch.findOne({ _id: req.params.id, ...await dispatchScope(req.user) }).session(session);
      if (!dispatch) throw new AppError("Dispatch not found.", 404);
      const body = req.body || {};
      if (allowedNext[dispatch.status] !== body.status) {
        throw new AppError("Dispatch status must advance one step at a time.", 409);
      }
      if (body.status === "SHIPPED") {
        if (body.trackingReference !== undefined) dispatch.trackingReference = body.trackingReference;
        dispatch.dispatchedAt = new Date();
        const result = await ProductBatch.updateMany(
          { _id: { $in: dispatch.batches }, status: "APPROVED" },
          { $set: { status: "DISPATCHED" } },
          { session },
        );
        if (result.modifiedCount !== dispatch.batches.length) {
          throw new AppError("One or more batches are no longer available for dispatch.", 409);
        }
      } else if (body.status === "DELIVERED") {
        dispatch.deliveredAt = new Date();
        const result = await CorporateOrder.updateOne(
          { _id: dispatch.order, status: "READY_TO_SHIP" },
          { $set: { status: "FULFILLED" } },
          { session },
        );
        if (!result.modifiedCount) throw new AppError("Order is no longer ready for fulfilment.", 409);
      }
      dispatch.status = body.status;
      dispatch.updatedBy = req.user._id;
      await dispatch.save({ session });
    });
  } finally {
    await session.endSession();
  }
  res.json({ success: true, message: `Dispatch marked ${dispatch.status.toLowerCase()}.`, data: { dispatch } });
});

module.exports = { createDispatch, listDispatches, updateDispatchStatus };
