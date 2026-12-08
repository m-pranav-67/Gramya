const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  batchNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: "CorporateOrder", required: true, index: true },
  task: { type: mongoose.Schema.Types.ObjectId, ref: "ProductionTask", required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  artisan: { type: mongoose.Schema.Types.ObjectId, ref: "Artisan", required: true, index: true },
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", required: true, index: true },
  quantity: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ["IN_PRODUCTION", "AWAITING_QUALITY", "APPROVED", "REJECTED", "DISPATCHED"], default: "IN_PRODUCTION" },
  producedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.models.ProductBatch || mongoose.model("ProductBatch", schema);
