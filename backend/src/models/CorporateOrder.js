const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  orderNumber: { type: String, unique: true, sparse: true, trim: true, uppercase: true },
  orderId: { type: String, unique: true, sparse: true, trim: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  buyerName: { type: String, trim: true, maxlength: 160 },
  clientName: { type: String, trim: true },
  productId: { type: String, trim: true },
  quantity: { type: Number, min: 1 },
  deliveryDeadlineDays: { type: Number, min: 1 },
  sellingPricePerUnit: { type: Number, min: 0 },
  lineItems: [{
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
  }],
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", index: true },
  dueDate: { type: Date },
  status: {
    type: String,
    enum: [
      "SUBMITTED", "PLANNING", "IN_PRODUCTION", "QUALITY_CHECK", "READY_TO_SHIP", "FULFILLED", "CANCELLED",
      "PENDING", "EVALUATED", "APPROVED", "COMPLETED", "REJECTED",
    ],
    default: "SUBMITTED",
  },
  orderValue: { type: Number, min: 0 },
  estimatedCost: { type: Number, min: 0, default: 0 },
  estimatedMargin: { type: Number, default: 0 },
  costEstimateComplete: { type: Boolean, default: false },
  allocatedQuantities: [{ product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" }, quantity: { type: Number, min: 0, default: 0 } }],
  allocationApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  allocationApprovedAt: { type: Date },
  notes: { type: String, trim: true, maxlength: 1000 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  isTestRecord: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.models.CorporateOrder || mongoose.model("CorporateOrder", schema);
