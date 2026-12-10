const CorporateOrder = require("../models/CorporateOrder");
const Product = require("../models/Product");
const BillOfMaterials = require("../models/BillOfMaterials");
const Cluster = require("../models/Cluster");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { calculateOrderTotals } = require("../services/businessCalculations");

function orderScope(user) {
  if (user.role === "CLUSTER_MANAGER") {
    if (!user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    return { cluster: user.cluster };
  }
  if (user.role === "CORPORATE_BUYER") return { buyer: user._id };
  return {};
}

const listOrders = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const query = orderScope(req.user);
  if (req.query.status) query.status = req.query.status;
  const [items, total] = await Promise.all([
    CorporateOrder.find(query).populate("lineItems.product", "name sku").sort({ createdAt: -1 })
      .skip((page - 1) * limit).limit(limit),
    CorporateOrder.countDocuments(query),
  ]);
  res.json({
    success: true,
    message: "Orders retrieved successfully.",
    data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
  });
});

const getOrder = asyncHandler(async (req, res) => {
  const order = await CorporateOrder.findOne({ _id: req.params.id, ...orderScope(req.user) })
    .populate("lineItems.product", "name sku");
  if (!order) throw new AppError("Order not found.", 404);
  res.json({ success: true, message: "Order retrieved successfully.", data: { order } });
});

const createOrder = asyncHandler(async (req, res) => {
  const { orderNumber, buyerName, lineItems, dueDate, cluster, notes } = req.body || {};
  if (!orderNumber || !Array.isArray(lineItems) || !lineItems.length || !dueDate) {
    throw new AppError("orderNumber, lineItems, and dueDate are required.", 400);
  }
  if (req.user.role === "CORPORATE_BUYER" && cluster) {
    throw new AppError("Cluster assignment is part of the approval workflow.", 400);
  }
  if (cluster && req.user.role === "SUPER_ADMIN" && !(await Cluster.exists({ _id: cluster }))) {
    throw new AppError("Cluster not found.", 404);
  }
  const calculatedLines = [];
  for (const line of lineItems) {
    if (!line.product || !Number.isInteger(line.quantity) || line.quantity < 1) {
      throw new AppError("Each line item requires a product and positive integer quantity.", 400);
    }
    const product = await Product.findById(line.product);
    if (!product || !product.isActive) throw new AppError("An active product in each line item is required.", 422);
    const bom = await BillOfMaterials.findOne({ product: product._id });
    const materialCost = bom ? bom.items.reduce((sum, item) => sum + item.quantityPerUnit * item.unitCost, 0) : 0;
    calculatedLines.push({
      product: product._id,
      quantity: line.quantity,
      unitPrice: product.unitPrice,
      estimatedUnitCost: product.estimatedLaborCost + materialCost,
      hasBom: Boolean(bom),
    });
  }
  const totals = calculateOrderTotals(calculatedLines);
  const order = await CorporateOrder.create({
    orderNumber,
    buyer: req.user._id,
    buyerName: buyerName || req.user.name,
    lineItems: calculatedLines.map(({ product, quantity, unitPrice }) => ({ product, quantity, unitPrice })),
    cluster: req.user.role === "SUPER_ADMIN" ? cluster || undefined : undefined,
    dueDate,
    notes,
    createdBy: req.user._id,
    ...totals,
    costEstimateComplete: calculatedLines.every((line) => line.hasBom),
  });
  res.status(201).json({
    success: true,
    message: "Order created successfully.",
    data: { order, costEstimateComplete: calculatedLines.every((line) => line.hasBom) },
  });
});

const approveAllocation = asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (!["SUPER_ADMIN", "CLUSTER_MANAGER"].includes(req.user.role)) {
    throw new AppError("You do not have permission to approve an allocation.", 403);
  }
  const allocationScope = { _id: req.params.id };
  if (req.user.role === "CLUSTER_MANAGER") {
    if (!req.user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    allocationScope.$or = [{ cluster: req.user.cluster }, { cluster: null }];
  }
  const order = await CorporateOrder.findOne(allocationScope);
  if (!order) throw new AppError("Order not found.", 404);
  if (req.user.role === "CLUSTER_MANAGER") {
    if (body.cluster && String(body.cluster) !== String(req.user.cluster)) {
      throw new AppError("You may only approve allocations for your assigned cluster.", 403);
    }
    if (!order.cluster) {
      order.cluster = req.user.cluster;
    }
  } else if (body.cluster && req.user.role === "SUPER_ADMIN") {
    if (!(await Cluster.exists({ _id: body.cluster }))) throw new AppError("Cluster not found.", 404);
    order.cluster = body.cluster;
  }
  if (!order.cluster) throw new AppError("A cluster must be assigned before allocation approval.", 400);
  if (!["SUBMITTED", "PLANNING"].includes(order.status)) {
    throw new AppError("This order is not awaiting allocation approval.", 409);
  }
  if (req.user.role === "CLUSTER_MANAGER" && String(req.user.cluster) !== String(order.cluster)) {
    throw new AppError("You may only approve allocations for your assigned cluster.", 403);
  }
  order.status = "PLANNING";
  order.allocationApprovedBy = req.user._id;
  order.allocationApprovedAt = new Date();
  await order.save();
  res.json({ success: true, message: "Production allocation approved.", data: { order } });
});

module.exports = { approveAllocation, createOrder, getOrder, listOrders };
