const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  clusterId: { type: String, unique: true, sparse: true, trim: true },
  name: { type: String, required: true, trim: true, unique: true, maxlength: 120 },
  region: { type: String, trim: true, maxlength: 120, default: "Tamil Nadu" },
  address: { type: String, trim: true, maxlength: 300 },
  manager: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  maxDailyCapacityUnits: { type: Number, default: 0, min: 0 },
  activeArtisanCount: { type: Number, default: 0, min: 0 },
  workingHoursPerDay: { type: Number, default: 8, min: 1, max: 24 },
  productionCostPerUnit: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
  isTestRecord: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.models.Cluster || mongoose.model("Cluster", schema);
