const mongoose = require('mongoose');

const corporateOrderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true, trim: true },
    clientName: { type: String, required: true, trim: true },
    productId: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    deliveryDeadlineDays: { type: Number, required: true, min: 1 },
    sellingPricePerUnit: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['PENDING', 'EVALUATED', 'APPROVED', 'IN_PRODUCTION', 'COMPLETED', 'REJECTED'],
      default: 'PENDING',
    },
    isTestRecord: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CorporateOrder', corporateOrderSchema);
