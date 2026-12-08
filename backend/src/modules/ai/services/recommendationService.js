const Recommendation = require('../../../models/Recommendation');
const AuditLog = require('../../../models/AuditLog');
const { analyzeOrderFeasibility } = require('./feasibilityService');
const { analyzeDelayRisk } = require('./delayRiskService');

/**
 * Generates actionable recommendations from feasibility, material, and delay risk data.
 * AI suggests actions; manager approval is required before execution.
 */
async function generateRecommendationsForOrder(input, deps = {}) {
  const { orderId = `ORD-${Date.now()}`, productId, orderQuantity, deliveryDeadlineDays, materials } = input;

  const feasibility =
    deps.feasibilityResult ||
    (await analyzeOrderFeasibility(
      { productId, orderQuantity, deliveryDeadlineDays, materials },
      deps
    ));

  const delayRisk =
    deps.delayRiskResult ||
    (await analyzeDelayRisk(
      { orderId, productId, orderQuantity, deliveryDeadlineDays, materials },
      { ...deps, feasibilityResult: feasibility }
    ));

  const recommendations = [];

  if (feasibility.materialShortages && feasibility.materialShortages.length > 0) {
    const shortageNames = feasibility.materialShortages
      .map((s) => `${s.materialName} (short by ${s.shortageQuantity})`)
      .join(', ');

    recommendations.push({
      recommendationId: `REC-${orderId}-MAT`,
      orderId,
      priority: delayRisk.riskClassification === 'HIGH RISK' ? 'CRITICAL' : 'HIGH',
      problemIdentified: `Material shortage detected: ${shortageNames}`,
      explanation: `Order ${orderId} requires materials that exceed current inventory.`,
      supportingData: {
        shortages: feasibility.materialShortages,
        procurementRequirements: feasibility.procurementRequirements,
      },
      suggestedAction: 'Initiate procurement request for shortage materials.',
      expectedBenefit: 'Prevents production halt and reduces material delay risk.',
      requiresApproval: true,
      approvalStatus: 'PENDING',
    });
  }

  if (feasibility.feasibilityStatus === 'INFEASIBLE' || delayRisk.factors.capacityOverloadScore > 75) {
    recommendations.push({
      recommendationId: `REC-${orderId}-CAP`,
      orderId,
      priority: 'HIGH',
      problemIdentified: 'Artisan or cluster capacity bottleneck.',
      explanation:
        feasibility.reasonsForInfeasibility.join(' ') ||
        `Capacity overload score is ${delayRisk.factors.capacityOverloadScore}/100.`,
      supportingData: {
        capacitySummary: feasibility.capacitySummary,
        riskScore: delayRisk.riskScore,
      },
      suggestedAction: 'Reallocate production units to another eligible cluster or extend deadline.',
      expectedBenefit: 'Balances cluster workload and improves on-time delivery probability.',
      requiresApproval: true,
      approvalStatus: 'PENDING',
    });
  }

  if (recommendations.length === 0 && delayRisk.riskClassification === 'MEDIUM RISK') {
    recommendations.push({
      recommendationId: `REC-${orderId}-MON`,
      orderId,
      priority: 'MEDIUM',
      problemIdentified: 'Moderate production delay risk.',
      explanation: delayRisk.riskExplanation,
      supportingData: { riskScore: delayRisk.riskScore, factors: delayRisk.factors },
      suggestedAction: 'Monitor daily artisan output and pre-stage packaging materials.',
      expectedBenefit: 'Keeps order on track for 15-day delivery.',
      requiresApproval: true,
      approvalStatus: 'PENDING',
    });
  }

  return recommendations;
}

async function listRecommendations(filter = {}, deps = {}) {
  const RecModel = deps.Recommendation || Recommendation;
  return RecModel.find(filter).sort({ createdAt: -1 }).lean();
}

async function approveRecommendation(recommendationId, user, decision = 'APPROVED', deps = {}) {
  const RecModel = deps.Recommendation || Recommendation;
  const AuditModel = deps.AuditLog || AuditLog;

  const updated = await RecModel.findOneAndUpdate(
    { recommendationId },
    {
      approvalStatus: decision,
      approvedBy: user.userId,
      approvedAt: new Date(),
    },
    { new: true }
  ).lean();

  if (!updated) {
    const err = new Error(`Recommendation not found: ${recommendationId}`);
    err.statusCode = 404;
    throw err;
  }

  await AuditModel.create({
    action: `RECOMMENDATION_${decision}`,
    entityType: 'Recommendation',
    entityId: recommendationId,
    performedBy: user.userId,
    role: user.role,
    details: { orderId: updated.orderId, suggestedAction: updated.suggestedAction },
  });

  return updated;
}

module.exports = {
  generateRecommendationsForOrder,
  listRecommendations,
  approveRecommendation,
};
