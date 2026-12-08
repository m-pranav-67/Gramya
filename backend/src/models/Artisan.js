const mongoose = require('mongoose');

const artisanSchema = new mongoose.Schema(
  {
    artisanId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    clusterId: { type: String, required: true, trim: true },
    skills: [{ type: String, trim: true }],
    skillLevel: { type: String, enum: ['BEGINNER', 'INTERMEDIATE', 'EXPERT'], default: 'INTERMEDIATE' },
    dailyCapacityUnits: { type: Number, default: 5, min: 0 },
    dailyWage: { type: Number, default: 450, min: 0 },
    pieceRate: { type: Number, default: 0, min: 0 },
    currentWorkloadUnits: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
    isTestRecord: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Artisan', artisanSchema);
