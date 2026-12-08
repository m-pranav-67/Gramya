const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, default: 'Handicraft' },
    unitSellingPrice: { type: Number, required: true, min: 0 },
    labourCostPerUnit: { type: Number, default: 0, min: 0 },
    packagingCostPerUnit: { type: Number, default: 0, min: 0 },
    otherExpensesPerUnit: { type: Number, default: 0, min: 0 },
    requiredSkills: [{ type: String, trim: true }],
    unitsPerArtisanPerDay: { type: Number, default: 5, min: 0.1 },
    isTestRecord: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Product', productSchema);
