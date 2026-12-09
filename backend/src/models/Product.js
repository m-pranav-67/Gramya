const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  sku: { type: String, unique: true, sparse: true, trim: true, uppercase: true },
  productId: { type: String, unique: true, sparse: true, trim: true },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  category: { type: String, trim: true, maxlength: 80, default: "Handicraft" },
  description: { type: String, trim: true, maxlength: 1000 },
  unitPrice: { type: Number, min: 0 },
  unitSellingPrice: { type: Number, min: 0 },
  estimatedLaborCost: { type: Number, min: 0, default: 0 },
  labourCostPerUnit: { type: Number, default: 0, min: 0 },
  packagingCostPerUnit: { type: Number, default: 0, min: 0 },
  otherExpensesPerUnit: { type: Number, default: 0, min: 0 },
  requiredSkills: [{ type: String, trim: true }],
  unitsPerArtisanPerDay: { type: Number, default: 5, min: 0.1 },
  isActive: { type: Boolean, default: true },
  isTestRecord: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.models.Product || mongoose.model("Product", schema);
