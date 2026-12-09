const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, unique: true },
  version: { type: Number, min: 1, default: 1 },
  items: [{
    materialName: { type: String, required: true, trim: true, maxlength: 120 },
    quantityPerUnit: { type: Number, required: true, min: 0.0001 },
    unit: { type: String, required: true, trim: true, maxlength: 30 },
    unitCost: { type: Number, min: 0, default: 0 },
  }],
}, { timestamps: true });

schema.pre("validate", function requireBomItems() {
  if (!this.items || this.items.length === 0) {
    this.invalidate("items", "A bill of materials must contain at least one material.");
  }
});

module.exports = mongoose.models.BillOfMaterials || mongoose.model("BillOfMaterials", schema);
