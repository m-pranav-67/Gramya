const mongoose = require('mongoose');

const clusterSchema = new mongoose.Schema(
  {
    clusterId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    region: { type: String, default: 'Tamil Nadu' },
    maxDailyCapacityUnits: { type: Number, required: true, min: 0 },
    activeArtisanCount: { type: Number, default: 0, min: 0 },
    workingHoursPerDay: { type: Number, default: 8, min: 1, max: 24 },
    productionCostPerUnit: { type: Number, default: 0, min: 0 },
    isTestRecord: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Cluster', clusterSchema);
