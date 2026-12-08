const mongoose = require('mongoose');

const recommendationSchema = new mongoose.Schema(
  {
    recommendationId: { type: String, required: true, unique: true, trim: true },
    orderId: { type: String, required: true, trim: true },
    priority: {
      type: String,
      enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'],
      required: true,
    },
    problemIdentified: { type: String, required: true },
    explanation: { type: String, required: true },
    supportingData: { type: mongoose.Schema.Types.Mixed, default: {} },
    suggestedAction: { type: String, required: true },
    expectedBenefit: { type: String, required: true },
    requiresApproval: { type: Boolean, default: true },
    approvalStatus: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
    },
    approvedBy: { type: String, default: null },
    approvedAt: { type: Date, default: null },
    isTestRecord: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Recommendation', recommendationSchema);
