const mongoose = require('mongoose');

const bomItemSchema = new mongoose.Schema(
  {
    materialId: { type: String, required: true, trim: true },
    materialName: { type: String, trim: true },
    quantityPerUnit: { type: Number, required: true, min: 0 },
    wastagePercentage: { type: Number, default: 0, min: 0, max: 100 },
    isPackaging: { type: Boolean, default: false },
  },
  { _id: false }
);

const bomSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, unique: true, trim: true },
    items: { type: [bomItemSchema], default: [] },
    isTestRecord: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BOM', bomSchema);
