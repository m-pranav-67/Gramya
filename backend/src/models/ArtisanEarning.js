const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  task: { type: mongoose.Schema.Types.ObjectId, ref: "ProductionTask", required: true, unique: true },
  artisan: { type: mongoose.Schema.Types.ObjectId, ref: "Artisan", required: true, index: true },
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", required: true, index: true },
  units: { type: Number, required: true, min: 1 },
  amount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ["PENDING_APPROVAL", "APPROVED", "PAID", "REJECTED"], default: "PENDING_APPROVAL" },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  approvedAt: { type: Date },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  reviewedAt: { type: Date },
  reviewNote: { type: String, trim: true, maxlength: 500 },
  paidBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  paidAt: { type: Date },
}, { timestamps: true });

module.exports = mongoose.models.ArtisanEarning || mongoose.model("ArtisanEarning", schema);
