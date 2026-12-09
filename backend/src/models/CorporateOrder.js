const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  buyerName: { type: String, required: true, trim: true, maxlength: 160 },
  lineItems: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
  }],
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", index: true },
  dueDate: { type: Date, required: true },
  status: {
    type: String,
    enum: ["SUBMITTED", "PLANNING", "IN_PRODUCTION", "QUALITY_CHECK", "READY_TO_SHIP", "FULFILLED", "CANCELLED"],
    default: "SUBMITTED",
  },
  orderValue: { type: Number, min: 0, required: true },
  estimatedCost: { type: Number, min: 0, default: 0 },
  estimatedMargin: { type: Number, default: 0 },
  costEstimateComplete: { type: Boolean, default: false },
  allocatedQuantities: [{ product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" }, quantity: { type: Number, min: 0, default: 0 } }],
  allocationApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  allocationApprovedAt: { type: Date },
  notes: { type: String, trim: true, maxlength: 1000 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

module.exports = mongoose.models.CorporateOrder || mongoose.model("CorporateOrder", schema);
