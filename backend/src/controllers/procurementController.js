const mongoose = require("mongoose");
const Inventory = require("../models/Inventory");
const Procurement = require("../models/Procurement");
const Cluster = require("../models/Cluster");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { assertProcurementReviewAllowed } = require("../services/approvalPolicy");

function clusterScope(user) {
  if (user.role !== "CLUSTER_MANAGER") return {};
  if (!user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
  return { cluster: user.cluster };
}

const listRequests = asyncHandler(async (req, res) => {
  const query = clusterScope(req.user);
  if (req.query.status) query.status = req.query.status;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const [items, total] = await Promise.all([
    Procurement.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Procurement.countDocuments(query),
  ]);
  res.json({
    success: true,
    message: "Procurement requests retrieved successfully.",
    data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
  });
});

const createRequest = asyncHandler(async (req, res) => {
  const { requestNumber, cluster, items, notes } = req.body || {};
  if (!requestNumber || !cluster || !Array.isArray(items) || !items.length) {
    throw new AppError("requestNumber, cluster, and at least one item are required.", 400);
  }
  if (req.user.role === "CLUSTER_MANAGER" && String(req.user.cluster) !== String(cluster)) {
    throw new AppError("You may only request procurement for your assigned cluster.", 403);
  }
  if (!(await Cluster.exists({ _id: cluster }))) throw new AppError("Cluster not found.", 404);
  const seenMaterials = new Set();
  for (const item of items) {
    const materialKey = typeof item.materialName === "string" ? item.materialName.toLowerCase().trim() : "";
    if (!materialKey || seenMaterials.has(materialKey) || !item.unit
        || !Number.isFinite(item.quantity) || item.quantity <= 0
        || !Number.isFinite(item.estimatedUnitCost) || item.estimatedUnitCost < 0) {
      throw new AppError("Each item needs a unique materialName, unit, positive quantity, and non-negative estimatedUnitCost.", 400);
    }
    seenMaterials.add(materialKey);
  }
  const estimatedTotal = items.reduce((sum, item) => sum + item.quantity * item.estimatedUnitCost, 0);
  const request = await Procurement.create({
    requestNumber,
    cluster: req.user.role === "CLUSTER_MANAGER" ? req.user.cluster : cluster,
    requestedBy: req.user._id,
    items,
    estimatedTotal,
    notes,
  });
  res.status(201).json({
    success: true,
    message: "Procurement request submitted for approval.",
    data: { request },
  });
});

async function reviewRequest(req, res, status) {
  const request = await Procurement.findOne({ _id: req.params.id, ...clusterScope(req.user) });
  if (!request) throw new AppError("Procurement request not found.", 404);
  assertProcurementReviewAllowed(request, req.user._id);
  const now = new Date();
  const updates = status === "APPROVED"
    ? { status, approvedBy: req.user._id, approvedAt: now, reviewedBy: req.user._id, reviewedAt: now }
    : { status, reviewedBy: req.user._id, reviewedAt: now, reviewNote: (req.body || {}).note || "" };
  const reviewed = await Procurement.findOneAndUpdate(
    { _id: request._id, status: "PENDING_APPROVAL" },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!reviewed) throw new AppError("Procurement request has already been reviewed.", 409);
  res.json({ success: true, message: `Procurement request ${status.toLowerCase()}.`, data: { request: reviewed } });
}

const approveRequest = asyncHandler(async (req, res) => reviewRequest(req, res, "APPROVED"));
const rejectRequest = asyncHandler(async (req, res) => reviewRequest(req, res, "REJECTED"));

const confirmPurchase = asyncHandler(async (req, res) => {
  const request = await Procurement.findOneAndUpdate(
    { _id: req.params.id, status: "APPROVED" },
    { $set: { status: "ORDERED", confirmedBy: req.user._id, confirmedAt: new Date() } },
    { new: true, runValidators: true },
  );
  if (!request) throw new AppError("Only an approved procurement request can be confirmed.", 409);
  res.json({
    success: true,
    message: "Purchase confirmation recorded; no external purchase was made.",
    data: { request },
  });
});

const receivePurchase = asyncHandler(async (req, res) => {
  const received = (req.body || {}).items;
  if (!Array.isArray(received) || !received.length) {
    throw new AppError("At least one received item is required.", 400);
  }

  const session = await mongoose.startSession();
  let request;
  try {
    await session.withTransaction(async () => {
      request = await Procurement.findOne({ _id: req.params.id, status: "ORDERED" }).session(session);
      if (!request) throw new AppError("Only a confirmed purchase can be received.", 409);
      for (const receipt of received) {
        const requestedItem = request.items.find(
          (item) => item.materialName.toLowerCase() === String(receipt.materialName).toLowerCase(),
        );
        if (!requestedItem || !Number.isFinite(receipt.quantity) || receipt.quantity <= 0) {
          throw new AppError("Each received material must be requested and have a positive quantity.", 400);
        }
        const recorded = request.receivedItems.find(
          (item) => item.materialName.toLowerCase() === requestedItem.materialName.toLowerCase(),
        );
        const alreadyReceived = recorded ? recorded.quantity : 0;
        if (alreadyReceived + receipt.quantity > requestedItem.quantity) {
          throw new AppError("Received quantity exceeds the approved procurement request.", 400);
        }
        if (recorded) recorded.quantity += receipt.quantity;
        else request.receivedItems.push({ materialName: requestedItem.materialName, quantity: receipt.quantity });

        const existingStock = await Inventory.findOne({
          cluster: request.cluster,
          materialName: requestedItem.materialName,
        }).session(session);
        if (existingStock && existingStock.unit !== requestedItem.unit) {
          throw new AppError("Procurement unit does not match the cluster inventory unit.", 409);
        }
        await Inventory.findOneAndUpdate(
          { cluster: request.cluster, materialName: requestedItem.materialName },
          {
            $inc: { onHand: receipt.quantity },
            $setOnInsert: {
              unit: requestedItem.unit,
              reserved: 0,
              reorderLevel: 0,
              unitCost: requestedItem.estimatedUnitCost,
            },
          },
          { upsert: true, new: true, runValidators: true, session },
        );
      }

      const allReceived = request.items.every((item) => {
        const recorded = request.receivedItems.find(
          (entry) => entry.materialName.toLowerCase() === item.materialName.toLowerCase(),
        );
        return recorded && recorded.quantity === item.quantity;
      });
      if (allReceived) request.status = "RECEIVED";
      await request.save({ session });
    });
  } finally {
    await session.endSession();
  }
  res.json({ success: true, message: "Inventory receipt recorded.", data: { request } });
});

const updateRequest = asyncHandler(async (req, res) => {
  const doc = await PurchaseRequest.findById(req.params.id);
  if (!doc) throw new AppError("Purchase request not found.", 404);
  if (!["PENDING", "PENDING_APPROVAL"].includes(doc.status)) {
    throw new AppError("Only pending purchase requests can be updated.", 409);
  }
  if (req.user.role === "CLUSTER_MANAGER" && String(req.user.cluster) !== String(doc.cluster)) {
    throw new AppError("You may only update purchase requests in your assigned cluster.", 403);
  }
  const { items, notes, cluster } = req.body || {};
  if (Array.isArray(items) && items.length > 0) {
    doc.items = items;
  }
  if (notes !== undefined) doc.notes = notes;
  if (cluster && req.user.role === "SUPER_ADMIN") doc.cluster = cluster;
  await doc.save();
  res.json({ success: true, message: "Purchase request updated successfully.", data: { item: doc } });
});

module.exports = {
  approveRequest,
  confirmPurchase,
  createRequest,
  updateRequest,
  listRequests,
  receivePurchase,
  rejectRequest,
};
