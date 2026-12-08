const mongoose = require("mongoose");
const Artisan = require("../models/Artisan");
const ArtisanEarning = require("../models/ArtisanEarning");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { assertEarningCanBePaid } = require("../services/approvalPolicy");

async function earningScope(user) {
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

const listEarnings = asyncHandler(async (req, res) => {
  const query = await earningScope(req.user);
  if (req.query.status) query.status = req.query.status;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const [items, total] = await Promise.all([
    ArtisanEarning.find(query).populate("artisan task", "name status quantity").sort({ createdAt: -1 })
      .skip((page - 1) * limit).limit(limit),
    ArtisanEarning.countDocuments(query),
  ]);
  res.json({
    success: true,
    message: "Earnings retrieved successfully.",
    data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
  });
});

const approveEarning = asyncHandler(async (req, res) => {
  const query = { _id: req.params.id, status: "PENDING_APPROVAL" };
  if (req.user.role === "CLUSTER_MANAGER") {
    if (!req.user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    query.cluster = req.user.cluster;
  }
  const earning = await ArtisanEarning.findOneAndUpdate(
    query,
    { $set: {
      status: "APPROVED",
      approvedBy: req.user._id,
      approvedAt: new Date(),
      reviewedBy: req.user._id,
      reviewedAt: new Date(),
    } },
    { new: true, runValidators: true },
  );
  if (!earning) throw new AppError("Pending earning not found or already reviewed.", 409);
  res.json({ success: true, message: "Earning approved for payment.", data: { earning } });
});

const rejectEarning = asyncHandler(async (req, res) => {
  const query = { _id: req.params.id, status: "PENDING_APPROVAL" };
  if (req.user.role === "CLUSTER_MANAGER") {
    if (!req.user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    query.cluster = req.user.cluster;
  }
  const earning = await ArtisanEarning.findOneAndUpdate(
    query,
    { $set: {
      status: "REJECTED",
      reviewedBy: req.user._id,
      reviewedAt: new Date(),
      reviewNote: (req.body || {}).note || "",
    } },
    { new: true, runValidators: true },
  );
  if (!earning) throw new AppError("Pending earning not found or already reviewed.", 409);
  res.json({ success: true, message: "Earning rejected.", data: { earning } });
});

const markEarningPaid = asyncHandler(async (req, res) => {
  const existing = await ArtisanEarning.findById(req.params.id).select("status");
  if (!existing) throw new AppError("Earning not found.", 404);
  assertEarningCanBePaid(existing.status);
  const earning = await ArtisanEarning.findOneAndUpdate(
    { _id: req.params.id, status: "APPROVED" },
    { $set: { status: "PAID", paidBy: req.user._id, paidAt: new Date() } },
    { new: true, runValidators: true },
  );
  if (!earning) throw new AppError("Earning has already changed state.", 409);
  res.json({
    success: true,
    message: "Earning marked paid. No payment gateway was called.",
    data: { earning },
  });
});

module.exports = { approveEarning, listEarnings, markEarningPaid, rejectEarning };
