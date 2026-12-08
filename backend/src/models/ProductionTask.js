const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: "CorporateOrder", required: true, index: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  artisan: { type: mongoose.Schema.Types.ObjectId, ref: "Artisan", required: true, index: true },
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", required: true, index: true },
  quantity: { type: Number, required: true, min: 1 },
  completedQuantity: { type: Number, min: 0, default: 0 },
  pieceRate: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ["PENDING_APPROVAL", "ACTIVE", "IN_PROGRESS", "COMPLETED", "REJECTED", "CANCELLED"],
    default: "PENDING_APPROVAL",
  },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  approvedAt: { type: Date },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  reviewedAt: { type: Date },
  reviewNote: { type: String, trim: true, maxlength: 500 },
  dueDate: { type: Date, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

module.exports = mongoose.models.ProductionTask || mongoose.model("ProductionTask", schema);
