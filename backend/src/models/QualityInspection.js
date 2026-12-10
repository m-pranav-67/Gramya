const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  batch: { type: mongoose.Schema.Types.ObjectId, ref: "ProductBatch", required: true, index: true },
  inspector: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", required: true, index: true },
  result: { type: String, enum: ["PENDING", "PASSED", "FAILED", "REWORK"], default: "PENDING" },
  checks: [{ name: { type: String, required: true }, passed: { type: Boolean, required: true }, notes: String }],
  notes: { type: String, trim: true, maxlength: 1000 },
  inspectedAt: { type: Date },
}, { timestamps: true });

schema.index({ batch: 1 }, { unique: true });
module.exports = mongoose.models.QualityInspection || mongoose.model("QualityInspection", schema);
