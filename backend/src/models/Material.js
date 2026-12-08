const mongoose = require('mongoose');

const materialSchema = new mongoose.Schema(
  {
    materialId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    unit: { type: String, required: true, default: 'unit' },
    unitCost: { type: Number, required: true, min: 0 },
    leadTimeDays: { type: Number, default: 3, min: 0 },
    reorderLevel: { type: Number, default: 100, min: 0 },
    isTestRecord: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Material', materialSchema);
