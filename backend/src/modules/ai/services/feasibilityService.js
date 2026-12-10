const Product = require('../../../models/Product');
const Artisan = require('../../../models/Artisan');
const Cluster = require('../../../models/Cluster');
const { analyzeMaterialRequirements } = require('./materialService');
const { calculateProductionCost } = require('./costService');

const MIN_ACCEPTABLE_MARGIN_PCT = 10;

/**
 * Evaluates whether a corporate order can be fulfilled.
 * Returns FEASIBLE, FEASIBLE_WITH_RISK, or INFEASIBLE.
 */
async function analyzeOrderFeasibility(
  {
    productId,
    orderQuantity,
    deliveryDeadlineDays,
    availableWorkingDays,
    sellingPricePerUnit,
    labourCostPerUnit,
    packagingCostPerUnit,
    otherExpenses,
    materials,
  },
  deps = {}
) {
  const ProductModel = deps.Product || Product;
  const ArtisanModel = deps.Artisan || Artisan;
  const ClusterModel = deps.Cluster || Cluster;

  const effectiveWorkingDays = availableWorkingDays ?? deliveryDeadlineDays;

  const [productDoc, artisans, clusters, materialAnalysis] = await Promise.all([
    deps.productDoc
      ? Promise.resolve(deps.productDoc)
      : ProductModel.findOne({ $or: [{ productId }, { sku: productId }] }).lean(),
    deps.artisans
      ? Promise.resolve(deps.artisans)
      : ArtisanModel.find({ isActive: true }).lean(),
    deps.clusters
      ? Promise.resolve(deps.clusters)
      : ClusterModel.find({}).lean(),
    analyzeMaterialRequirements(
      { productId, orderQuantity, deliveryDeadlineDays, materials },
      deps
    ),
  ]);

  const costSummary = await calculateProductionCost(
    {
      productId,
      orderQuantity,
      sellingPricePerUnit,
      labourCostPerUnit,
      packagingCostPerUnit,
      otherExpenses,
      materials,
    },
    { ...deps, productDoc, skipProductLookup: true }
  );

  // Skill & capacity evaluation
  const requiredSkills = productDoc?.requiredSkills || [];
  const qualifiedArtisans =
    requiredSkills.length > 0
      ? artisans.filter((a) =>
          requiredSkills.every((skill) => (a.skills || []).includes(skill))
        )
      : artisans;

  const totalArtisanDailyCapacity = qualifiedArtisans.reduce(
    (sum, a) => sum + (Number(a.dailyCapacityUnits) || 0),
    0
  );

  const totalClusterDailyCapacity = clusters.reduce(
    (sum, c) => sum + (Number(c.maxDailyCapacityUnits) || 0),
    0
  );

  const effectiveDailyCapacity =
    totalClusterDailyCapacity > 0
      ? Math.min(totalArtisanDailyCapacity, totalClusterDailyCapacity)
      : totalArtisanDailyCapacity;

  const maxMaterialLeadTime = materialAnalysis.potentialDelayMaterials.reduce(
    (max, m) => Math.max(max, m.leadTimeDays || 0),
    0
  );

  const productionDaysNeeded =
    effectiveDailyCapacity > 0 ? Math.ceil(orderQuantity / effectiveDailyCapacity) : Infinity;

  const estimatedProductionDurationDays =
    productionDaysNeeded === Infinity
      ? null
      : productionDaysNeeded + (materialAnalysis.hasShortages ? maxMaterialLeadTime : 0);

  const capacityWarnings = [];
  const reasonsForInfeasibility = [];
  const suggestedChanges = [];

  if (qualifiedArtisans.length === 0) {
    reasonsForInfeasibility.push('No active artisans found with the required skills.');
    suggestedChanges.push('Onboard or train artisans with required product skills.');
  } else if (effectiveDailyCapacity <= 0) {
    reasonsForInfeasibility.push('Total daily production capacity is zero.');
    suggestedChanges.push('Allocate active artisan clusters with available daily capacity.');
  } else if (productionDaysNeeded > effectiveWorkingDays) {
    reasonsForInfeasibility.push(
      `Required production time (${productionDaysNeeded} days) exceeds available working days (${effectiveWorkingDays} days).`
    );
    suggestedChanges.push(
      `Extend delivery deadline to at least ${estimatedProductionDurationDays} days or add more artisan capacity.`
    );
  } else if (productionDaysNeeded >= effectiveWorkingDays * 0.85) {
    capacityWarnings.push(
      `Tight schedule: production requires ${productionDaysNeeded} of ${effectiveWorkingDays} available working days.`
    );
  }

  if (materialAnalysis.hasShortages) {
    if (
      estimatedProductionDurationDays !== null &&
      estimatedProductionDurationDays > effectiveWorkingDays
    ) {
      reasonsForInfeasibility.push(
        `Material shortages with lead times up to ${maxMaterialLeadTime} days push completion (${estimatedProductionDurationDays} days) past the ${deliveryDeadlineDays}-day deadline.`
      );
      suggestedChanges.push('Expedite raw material procurement or split the order into phased deliveries.');
    } else {
      capacityWarnings.push(
        `${materialAnalysis.shortages.length} material(s) have inventory shortages requiring procurement.`
      );
      suggestedChanges.push('Initiate immediate procurement for shortage materials.');
    }
  }

  if (materialAnalysis.lowStock.length > 0) {
    capacityWarnings.push(
      `${materialAnalysis.lowStock.length} material(s) will fall below reorder level after this order.`
    );
  }

  if (costSummary.totalRevenue > 0 && costSummary.grossProfit < 0) {
    reasonsForInfeasibility.push(
      `Order is unprofitable (Gross Profit: ₹${costSummary.grossProfit}).`
    );
    suggestedChanges.push('Increase selling price per unit or reduce production/material costs.');
  } else if (
    costSummary.totalRevenue > 0 &&
    costSummary.grossProfitMarginPercentage < MIN_ACCEPTABLE_MARGIN_PCT
  ) {
    capacityWarnings.push(
      `Low profit margin (${costSummary.grossProfitMarginPercentage}% < ${MIN_ACCEPTABLE_MARGIN_PCT}% target).`
    );
    suggestedChanges.push('Negotiate bulk material discounts or adjust unit selling price.');
  }

  let feasibilityStatus = 'FEASIBLE';
  if (reasonsForInfeasibility.length > 0) {
    feasibilityStatus = 'INFEASIBLE';
  } else if (capacityWarnings.length > 0 || materialAnalysis.hasShortages) {
    feasibilityStatus = 'FEASIBLE_WITH_RISK';
  }

  return {
    productId,
    orderQuantity,
    deliveryDeadlineDays,
    availableWorkingDays: effectiveWorkingDays,
    feasibilityStatus,
    materialShortages: materialAnalysis.shortages,
    procurementRequirements: materialAnalysis.procurementRequirements,
    capacityWarnings,
    estimatedProductionCost: costSummary.totalEstimatedProductionCost,
    expectedRevenue: costSummary.totalRevenue,
    expectedProfit: costSummary.grossProfit,
    profitMarginPercentage: costSummary.grossProfitMarginPercentage,
    estimatedProductionDurationDays,
    capacitySummary: {
      qualifiedArtisansCount: qualifiedArtisans.length,
      effectiveDailyCapacityUnits: effectiveDailyCapacity,
      productionDaysNeeded: productionDaysNeeded === Infinity ? null : productionDaysNeeded,
    },
    reasonsForInfeasibility,
    suggestedChanges,
  };
}

module.exports = {
  analyzeOrderFeasibility,
};
