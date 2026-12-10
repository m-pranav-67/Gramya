const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  dispatchNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: "CorporateOrder", required: true, unique: true },
  batches: [{ type: mongoose.Schema.Types.ObjectId, ref: "ProductBatch", required: true }],
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", required: true, index: true },
  status: { type: String, enum: ["READY", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED"], default: "READY" },
  trackingReference: { type: String, trim: true, maxlength: 120 },
  carrier: { type: String, trim: true, maxlength: 120 },
  trackingNumber: { type: String, trim: true, maxlength: 120 },
  dispatchedAt: { type: Date },
  deliveredAt: { type: Date },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

module.exports = mongoose.models.Dispatch || mongoose.model("Dispatch", schema);
