const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema(
  {
    materialId: { type: String, required: true, unique: true, trim: true },
    availableQuantity: { type: Number, required: true, default: 0, min: 0 },
    reservedQuantity: { type: Number, default: 0, min: 0 },
    warehouseLocation: { type: String, default: 'Main Hub' },
    isTestRecord: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Inventory', inventorySchema);
