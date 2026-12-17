const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema({
  artisan: { type: mongoose.Schema.Types.ObjectId, ref: "Artisan", required: true, index: true },
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, trim: true, minlength: 3, maxlength: 1000 },
  customerName: { type: String, trim: true, maxlength: 100, default: "Verified Customer" },
}, { timestamps: true });

reviewSchema.index({ artisan: 1, createdAt: -1 });

module.exports = mongoose.models.Review || mongoose.model("Review", reviewSchema);
