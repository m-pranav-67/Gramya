const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", unique: true, sparse: true },
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  phone: { type: String, trim: true, maxlength: 30 },
  skills: [{ type: String, trim: true, maxlength: 80 }],
  status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
  weeklyCapacity: { type: Number, min: 0, default: 0 },
  joinedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.models.Artisan || mongoose.model("Artisan", schema);
