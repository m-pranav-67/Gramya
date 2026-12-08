const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, unique: true, maxlength: 120 },
  region: { type: String, required: true, trim: true, maxlength: 120 },
  address: { type: String, trim: true, maxlength: 300 },
  manager: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.models.Cluster || mongoose.model("Cluster", schema);
