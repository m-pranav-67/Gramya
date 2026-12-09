const CorporateOrder = require('../../../models/CorporateOrder');
const { analyzeOrderFeasibility } = require('./feasibilityService');

const DEFAULT_RISK_WEIGHTS = {
  deadlinePressure: 0.35,
  materialShortage: 0.25,
  qualityRejection: 0.20,
  capacityOverload: 0.20,
};

function clampScore(val) {
  return Math.max(0, Math.min(100, Math.round(val * 100) / 100));
}

function classifyRisk(score) {
  if (score <= 30) return 'LOW RISK';
  if (score <= 60) return 'MEDIUM RISK';
  return 'HIGH RISK';
}

/**
 * Transparent rule-based weighted risk-scoring engine.
 * Not a trained predictive ML model.
 */
async function analyzeDelayRisk(input, deps = {}) {
  const {
    orderId = `ORD-${Date.now()}`,
    productId,
    orderQuantity,
    deliveryDeadlineDays,
    qualityRejectionRatePct = 5, // historical/expected rejection % (0..100)
    weights: customWeights = {},
    materials,
    startDate = new Date().toISOString().split('T')[0],
  } = input;

  const weights = { ...DEFAULT_RISK_WEIGHTS, ...customWeights };

  const feasibility =
    deps.feasibilityResult ||
    (await analyzeOrderFeasibility(
      { productId, orderQuantity, deliveryDeadlineDays, materials },
      deps
    ));

  // 1. Deadline Pressure (0-100): ratio of estimated duration to deadline
  const estDays = feasibility.estimatedProductionDurationDays;
  let deadlinePressureScore = 100;
  if (estDays !== null && deliveryDeadlineDays > 0) {
    const ratio = estDays / deliveryDeadlineDays;
    deadlinePressureScore = clampScore(ratio <= 0.5 ? ratio * 40 : ratio * 85);
  }

  // 2. Material Shortage (0-100): based on number of shortage items & max lead time
  const shortages = feasibility.materialShortages || [];
  let materialShortageScore = 0;
  if (shortages.length > 0) {
    const totalReq = shortages.reduce((s, m) => s + (m.requiredQuantity || 1), 0);
    const totalShort = shortages.reduce((s, m) => s + (m.shortageQuantity || 0), 0);
    const shortRatio = totalReq > 0 ? totalShort / totalReq : 1;
    materialShortageScore = clampScore(40 + shortRatio * 60);
  }

  // 3. Quality Rejection Risk (0-100): normalized from rejection rate (e.g. 20% => 100)
  const qualityRejectionScore = clampScore((qualityRejectionRatePct / 20) * 100);

  // 4. Capacity Overload (0-100): ratio of required daily rate to effective daily capacity
  const dailyCap = feasibility.capacitySummary?.effectiveDailyCapacityUnits || 0;
  const requiredDailyRate = deliveryDeadlineDays > 0 ? orderQuantity / deliveryDeadlineDays : orderQuantity;
  const capacityOverloadScore =
    dailyCap > 0 ? clampScore((requiredDailyRate / dailyCap) * 100) : 100;

  const riskScore = clampScore(
    weights.deadlinePressure * deadlinePressureScore +
      weights.materialShortage * materialShortageScore +
      weights.qualityRejection * qualityRejectionScore +
      weights.capacityOverload * capacityOverloadScore
  );

  const riskClassification = classifyRisk(riskScore);

  const completionDateObj = new Date(startDate);
  completionDateObj.setUTCDate(
    completionDateObj.getUTCDate() + (estDays !== null ? estDays : deliveryDeadlineDays)
  );
  const estimatedCompletionDate = completionDateObj.toISOString().split('T')[0];

  const explanations = [];
  const recommendedCorrectiveActions = [];

  if (deadlinePressureScore > 60) {
    explanations.push(`High deadline pressure (${deadlinePressureScore}/100).`);
    recommendedCorrectiveActions.push('Extend delivery deadline or add parallel artisan shifts.');
  }
  if (materialShortageScore > 0) {
    explanations.push(`Material shortage risk (${materialShortageScore}/100) for ${shortages.length} item(s).`);
    recommendedCorrectiveActions.push('Initiate immediate procurement for shortage materials.');
  }
  if (qualityRejectionScore > 50) {
    explanations.push(`Elevated quality rejection risk (${qualityRejectionScore}/100).`);
    recommendedCorrectiveActions.push('Assign quality-control checkpoints in high-volume clusters.');
  }
  if (capacityOverloadScore > 75) {
    explanations.push(`Artisan capacity overload (${capacityOverloadScore}/100).`);
    recommendedCorrectiveActions.push('Reallocate units to under-utilised clusters.');
  }
  if (explanations.length === 0) {
    explanations.push('All operational risk factors are within acceptable thresholds.');
  }

  return {
    orderId,
    productId,
    modelType: 'RULE_BASED_WEIGHTED_SCORING',
    note: 'Rule-based risk-scoring model, not a trained predictive ML model.',
    riskScore,
    riskClassification,
    factors: {
      deadlinePressureScore,
      materialShortageScore,
      qualityRejectionScore,
      capacityOverloadScore,
    },
    weights,
    estimatedCompletionDate,
    riskExplanation: explanations.join(' '),
    recommendedCorrectiveActions,
  };
}

async function getDelayRisksForOrders(deps = {}) {
  const OrderModel = deps.CorporateOrder || CorporateOrder;
  const orders = deps.orders || (await OrderModel.find({}).lean());
  const results = [];

  for (const order of orders) {
    const risk = await analyzeDelayRisk(
      {
        orderId: order.orderId,
        productId: order.productId,
        orderQuantity: order.quantity,
        deliveryDeadlineDays: order.deliveryDeadlineDays,
      },
      deps
    );
    results.push(risk);
  }

  return results;
}

module.exports = {
  analyzeDelayRisk,
  getDelayRisksForOrders,
  DEFAULT_RISK_WEIGHTS,
  classifyRisk,
};
