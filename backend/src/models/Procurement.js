const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  requestNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", required: true, index: true },
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  items: [{
    materialName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0.001 },
    unit: { type: String, required: true, trim: true },
    estimatedUnitCost: { type: Number, required: true, min: 0 },
  }],
  estimatedTotal: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["PENDING_APPROVAL", "APPROVED", "REJECTED", "ORDERED", "RECEIVED"], default: "PENDING_APPROVAL" },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  approvedAt: { type: Date },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  reviewedAt: { type: Date },
  reviewNote: { type: String, trim: true, maxlength: 500 },
  confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  confirmedAt: { type: Date },
  receivedItems: [{
    materialName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
  }],
  notes: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

module.exports = mongoose.models.Procurement || mongoose.model("Procurement", schema);
