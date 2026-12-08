const Product = require('../../../models/Product');
const Artisan = require('../../../models/Artisan');
const Cluster = require('../../../models/Cluster');
const { analyzeMaterialRequirements } = require('../../ai/services/materialService');
const { calculateProductionCost } = require('../../ai/services/costService');
const { toPaise, toRupees, roundPercentage } = require('../../ai/utils/calculations');

const DEFAULT_WEIGHTS = {
  W1: 0.35, // Production Cost Score
  W2: 0.30, // Deadline Risk Score
  W3: 0.20, // Workload Imbalance Score
  W4: 0.15, // Capacity Utilisation Penalty
};

function getArtisanUnitCost(artisan, productDoc) {
  if (artisan.pieceRate && artisan.pieceRate > 0) {
    return Number(artisan.pieceRate);
  }
  if (artisan.dailyWage > 0 && artisan.dailyCapacityUnits > 0) {
    return artisan.dailyWage / artisan.dailyCapacityUnits;
  }
  return productDoc?.labourCostPerUnit ?? 0;
}

function scoreAllocation(artisanAssignments, clusterMap, totalQty, workingDays, weights) {
  let totalCostPaise = 0;
  let maxDaysUsed = 0;
  const utilisations = [];

  const clusterUsed = new Map();
  for (const a of artisanAssignments) {
    if (a.assignedQuantity <= 0) continue;
    totalCostPaise += Math.round(a.assignedQuantity * toPaise(a.unitCost));
    const days = a.dailyCapacityUnits > 0 ? a.assignedQuantity / a.dailyCapacityUnits : workingDays;
    if (days > maxDaysUsed) maxDaysUsed = days;
    utilisations.push(a.maxCapacity > 0 ? a.assignedQuantity / a.maxCapacity : 0);
    clusterUsed.set(a.clusterId, (clusterUsed.get(a.clusterId) || 0) + a.assignedQuantity);
  }

  const avgCostPerUnit = totalQty > 0 ? toRupees(totalCostPaise) / totalQty : 0;
  const costScore = avgCostPerUnit; // normalized later or used directly
  const deadlineRiskScore = workingDays > 0 ? (maxDaysUsed / workingDays) * 100 : 100;

  let imbalanceScore = 0;
  if (utilisations.length > 1) {
    const mean = utilisations.reduce((s, u) => s + u, 0) / utilisations.length;
    const variance =
      utilisations.reduce((s, u) => s + Math.pow(u - mean, 2), 0) / utilisations.length;
    imbalanceScore = Math.sqrt(variance) * 100;
  }

  let clusterPenalty = 0;
  for (const [cid, used] of clusterUsed.entries()) {
    const c = clusterMap.get(cid);
    const cap = c ? c.effectiveMaxCapacity : used;
    const util = cap > 0 ? used / cap : 1;
    if (util > 0.95) clusterPenalty += (util - 0.95) * 100;
  }

  const totalScore =
    weights.W1 * costScore +
    weights.W2 * deadlineRiskScore +
    weights.W3 * imbalanceScore +
    weights.W4 * clusterPenalty;

  return {
    totalScore: Number(totalScore.toFixed(4)),
    breakdown: {
      costScore: Number(costScore.toFixed(2)),
      deadlineRiskScore: Number(deadlineRiskScore.toFixed(2)),
      workloadImbalanceScore: Number(imbalanceScore.toFixed(2)),
      capacityUtilisationPenalty: Number(clusterPenalty.toFixed(2)),
    },
  };
}

function buildGreedyCandidate(eligibleArtisans, clusterMap, requiredQuantity, strategy) {
  const sorted = [...eligibleArtisans].sort((a, b) => {
    if (strategy === 'COST_FIRST') return a.unitCost - b.unitCost;
    if (strategy === 'CAPACITY_FIRST') return b.maxCapacity - a.maxCapacity;
    // BALANCED: prefer lower current workload ratio, then lower cost
    const ratioA = a.maxCapacity > 0 ? a.currentWorkloadUnits / a.maxCapacity : 1;
    const ratioB = b.maxCapacity > 0 ? b.currentWorkloadUnits / b.maxCapacity : 1;
    return ratioA - ratioB || a.unitCost - b.unitCost;
  });

  const clusterRemaining = new Map();
  for (const [cid, c] of clusterMap.entries()) {
    clusterRemaining.set(cid, c.effectiveMaxCapacity);
  }

  let remaining = requiredQuantity;
  const assignments = sorted.map((a) => ({
    ...a,
    assignedQuantity: 0,
  }));

  for (const item of assignments) {
    if (remaining <= 0) break;
    const cRem = clusterRemaining.get(item.clusterId) ?? 0;
    const canTake = Math.min(remaining, item.maxCapacity, cRem);
    if (canTake > 0) {
      item.assignedQuantity = canTake;
      remaining -= canTake;
      clusterRemaining.set(item.clusterId, cRem - canTake);
    }
  }

  return { assignments, unassignedQuantity: remaining };
}

function runLocalSearch(assignments, clusterMap, totalQty, workingDays, weights, maxIterations = 50) {
  let current = assignments.map((a) => ({ ...a }));
  let bestScore = scoreAllocation(current, clusterMap, totalQty, workingDays, weights);

  const clusterUsed = new Map();
  for (const a of current) {
    clusterUsed.set(a.clusterId, (clusterUsed.get(a.clusterId) || 0) + a.assignedQuantity);
  }

  for (let iter = 0; iter < maxIterations; iter++) {
    let improved = false;

    // Find most loaded and least loaded artisans
    let maxIdx = -1;
    let minIdx = -1;
    let maxUtil = -1;
    let minUtil = Infinity;

    for (let i = 0; i < current.length; i++) {
      const a = current[i];
      if (a.maxCapacity <= 0) continue;
      const util = a.assignedQuantity / a.maxCapacity;
      if (a.assignedQuantity > 0 && util > maxUtil) {
        maxUtil = util;
        maxIdx = i;
      }
      const cCap = clusterMap.get(a.clusterId)?.effectiveMaxCapacity ?? a.maxCapacity;
      const cUsed = clusterUsed.get(a.clusterId) || 0;
      const clusterHasRoom = a.clusterId === current[maxIdx]?.clusterId || cUsed < cCap;
      if (a.assignedQuantity < a.maxCapacity && clusterHasRoom && util < minUtil) {
        minUtil = util;
        minIdx = i;
      }
    }

    if (maxIdx === -1 || minIdx === -1 || maxIdx === minIdx || maxUtil - minUtil < 0.05) {
      break;
    }

    const donor = current[maxIdx];
    const receiver = current[minIdx];
    const receiverClusterCap =
      clusterMap.get(receiver.clusterId)?.effectiveMaxCapacity ?? receiver.maxCapacity;
    const receiverClusterRoom =
      donor.clusterId === receiver.clusterId
        ? Infinity
        : receiverClusterCap - (clusterUsed.get(receiver.clusterId) || 0);

    const step = Math.min(
      Math.max(1, Math.floor((donor.assignedQuantity - receiver.assignedQuantity) / 4)),
      donor.assignedQuantity,
      receiver.maxCapacity - receiver.assignedQuantity,
      receiverClusterRoom
    );

    if (step <= 0) break;

    donor.assignedQuantity -= step;
    receiver.assignedQuantity += step;
    clusterUsed.set(donor.clusterId, (clusterUsed.get(donor.clusterId) || 0) - step);
    clusterUsed.set(receiver.clusterId, (clusterUsed.get(receiver.clusterId) || 0) + step);

    const candidateScore = scoreAllocation(current, clusterMap, totalQty, workingDays, weights);
    if (candidateScore.totalScore < bestScore.totalScore) {
      bestScore = candidateScore;
      improved = true;
    } else {
      // Revert move
      donor.assignedQuantity += step;
      receiver.assignedQuantity -= step;
      clusterUsed.set(donor.clusterId, (clusterUsed.get(donor.clusterId) || 0) + step);
      clusterUsed.set(receiver.clusterId, (clusterUsed.get(receiver.clusterId) || 0) - step);
    }

    if (!improved) break;
  }

  return { assignments: current, score: bestScore };
}

/**
 * 10-step Production Allocation & Optimisation Engine.
 */
async function allocateProduction(input, deps = {}) {
  const {
    orderId = `ORD-${Date.now()}`,
    productId,
    deliveryDeadlineDays,
    availableWorkingDays,
    sellingPricePerUnit,
    materials,
    weights: customWeights = {},
    maxSearchIterations = 50,
    strategy,
  } = input;

  const requiredQuantity = input.requiredQuantity ?? input.orderQuantity;
  const workingDays = availableWorkingDays ?? deliveryDeadlineDays;
  const weights = { ...DEFAULT_WEIGHTS, ...customWeights };

  const ProductModel = deps.Product || Product;
  const ArtisanModel = deps.Artisan || Artisan;
  const ClusterModel = deps.Cluster || Cluster;

  // Fetch ERP data
  const [productDoc, allArtisans, allClusters, materialAnalysis] = await Promise.all([
    deps.productDoc ? Promise.resolve(deps.productDoc) : ProductModel.findOne({ productId }).lean(),
    deps.artisans ? Promise.resolve(deps.artisans) : ArtisanModel.find({}).lean(),
    deps.clusters ? Promise.resolve(deps.clusters) : ClusterModel.find({}).lean(),
    analyzeMaterialRequirements(
      { productId, orderQuantity: requiredQuantity, deliveryDeadlineDays, materials },
      deps
    ),
  ]);

  const requiredSkills = productDoc?.requiredSkills || [];

  // STEP 2 & 3: Filter artisans by required skills and availability
  const eligibleArtisans = [];
  for (const artisan of allArtisans) {
    if (!artisan.isActive) continue;
    const hasSkills =
      requiredSkills.length === 0 ||
      requiredSkills.every((s) => (artisan.skills || []).includes(s));
    if (!hasSkills) continue;

    const dailyCap = Number(artisan.dailyCapacityUnits) || 0;
    if (dailyCap <= 0) continue;

    const grossCap = dailyCap * workingDays;
    const currentWorkload = Number(artisan.currentWorkloadUnits) || 0;
    const availableCap = Math.max(0, grossCap - currentWorkload);
    if (availableCap <= 0) continue;

    eligibleArtisans.push({
      artisanId: artisan.artisanId,
      name: artisan.name || artisan.artisanId,
      clusterId: artisan.clusterId,
      dailyCapacityUnits: dailyCap,
      currentWorkloadUnits: currentWorkload,
      maxCapacity: availableCap,
      unitCost: getArtisanUnitCost(artisan, productDoc),
    });
  }

  // STEP 5: Cluster-wise production capacity
  const clusterMap = new Map();
  for (const c of allClusters) {
    const clusterArtisans = eligibleArtisans.filter((a) => a.clusterId === c.clusterId);
    const sumArtisanCap = clusterArtisans.reduce((s, a) => s + a.maxCapacity, 0);
    const clusterMaxWindowCap = (Number(c.maxDailyCapacityUnits) || 0) * workingDays;
    const effectiveMaxCapacity =
      clusterMaxWindowCap > 0 ? Math.min(sumArtisanCap, clusterMaxWindowCap) : sumArtisanCap;

    clusterMap.set(c.clusterId, {
      clusterId: c.clusterId,
      clusterName: c.name || c.clusterId,
      availableArtisans: clusterArtisans.length,
      dailyCapacityUnits: Number(c.maxDailyCapacityUnits) || 0,
      effectiveMaxCapacity,
      productionCostPerUnit: Number(c.productionCostPerUnit) || 0,
    });
  }

  // STEP 6: Check Hard Constraints
  const infeasibilityReasons = [];
  const recommendations = [];

  if (eligibleArtisans.length === 0) {
    infeasibilityReasons.push('Insufficient skilled or available artisans for this product.');
    recommendations.push('Add available skilled artisans or train existing artisans.');
  }

  if (materialAnalysis.hasShortages) {
    infeasibilityReasons.push(
      `Missing raw materials: ${materialAnalysis.shortages
        .map((s) => `${s.materialName} (short by ${s.shortageQuantity})`)
        .join(', ')}.`
    );
    recommendations.push('Procure missing materials before starting production.');
  }

  const totalEffectiveCapacity = Array.from(clusterMap.values()).reduce(
    (s, c) => s + c.effectiveMaxCapacity,
    0
  );

  if (totalEffectiveCapacity < requiredQuantity) {
    infeasibilityReasons.push(
      `Insufficient capacity: max available capacity (${totalEffectiveCapacity} units in ${workingDays} days) is less than required quantity (${requiredQuantity} units).`
    );
    recommendations.push('Extend the delivery deadline, add skilled artisans, or split production into batches.');
  }

  if (infeasibilityReasons.length > 0) {
    return {
      orderId,
      productId,
      requiredQuantity,
      deliveryDeadlineDays,
      feasible: false,
      status: 'INFEASIBLE',
      infeasibilityReasons,
      recommendations,
      materialShortages: materialAnalysis.shortages,
      clusterAllocations: [],
      artisanAllocations: [],
      isGlobalOptimum: false,
      note: 'Heuristic feasibility check failed on one or more hard constraints.',
    };
  }

  // STEP 7-10: Generate candidates, score, and run local search
  const strategies = strategy ? [strategy] : ['COST_FIRST', 'CAPACITY_FIRST', 'BALANCED'];
  let bestResult = null;

  for (const strat of strategies) {
    const candidate = buildGreedyCandidate(eligibleArtisans, clusterMap, requiredQuantity, strat);
    if (candidate.unassignedQuantity > 0) continue;

    const searched = runLocalSearch(
      candidate.assignments,
      clusterMap,
      requiredQuantity,
      workingDays,
      weights,
      maxSearchIterations
    );

    if (!bestResult || searched.score.totalScore < bestResult.score.totalScore) {
      bestResult = { ...searched, strategy: strat };
    }
  }

  const activeArtisanAllocations = bestResult.assignments
    .filter((a) => a.assignedQuantity > 0)
    .map((a) => {
      const expectedWorkingDays = Math.ceil(a.assignedQuantity / a.dailyCapacityUnits);
      const estimatedEarnings = toRupees(Math.round(a.assignedQuantity * toPaise(a.unitCost)));
      return {
        artisanId: a.artisanId,
        artisanName: a.name,
        clusterId: a.clusterId,
        assignedQuantity: a.assignedQuantity,
        expectedWorkingDays,
        estimatedEarnings,
        assignedProductionTask: `${productId} Production`,
      };
    });

  // Aggregate cluster-wise allocations
  const clusterAllocMap = new Map();
  for (const a of activeArtisanAllocations) {
    if (!clusterAllocMap.has(a.clusterId)) {
      const cInfo = clusterMap.get(a.clusterId);
      clusterAllocMap.set(a.clusterId, {
        clusterId: a.clusterId,
        clusterName: cInfo?.clusterName || a.clusterId,
        allocatedQuantity: 0,
        availableCapacity: cInfo?.effectiveMaxCapacity || 0,
        capacityUtilisationPercentage: 0,
        estimatedCompletionDurationDays: 0,
        estimatedProductionCost: 0,
      });
    }
    const cAlloc = clusterAllocMap.get(a.clusterId);
    cAlloc.allocatedQuantity += a.assignedQuantity;
    cAlloc.estimatedProductionCost = Number(
      (cAlloc.estimatedProductionCost + a.estimatedEarnings).toFixed(2)
    );
    if (a.expectedWorkingDays > cAlloc.estimatedCompletionDurationDays) {
      cAlloc.estimatedCompletionDurationDays = a.expectedWorkingDays;
    }
  }

  const clusterAllocations = Array.from(clusterAllocMap.values()).map((c) => ({
    ...c,
    capacityUtilisationPercentage:
      c.availableCapacity > 0 ? roundPercentage((c.allocatedQuantity / c.availableCapacity) * 100, 2) : 0,
  }));

  const costSummary = await calculateProductionCost(
    {
      productId,
      orderQuantity: requiredQuantity,
      sellingPricePerUnit,
      materials,
    },
    { ...deps, productDoc, skipProductLookup: true }
  );

  const maxCompletionDays = clusterAllocations.reduce(
    (m, c) => Math.max(m, c.estimatedCompletionDurationDays),
    0
  );

  return {
    orderId,
    productId,
    requiredQuantity,
    deliveryDeadlineDays,
    feasible: true,
    status: 'FEASIBLE',
    strategyUsed: bestResult.strategy,
    objectiveScore: bestResult.score,
    estimatedCompletionDurationDays: maxCompletionDays,
    estimatedTotalProductionCost: costSummary.totalEstimatedProductionCost,
    clusterAllocations,
    artisanAllocations: activeArtisanAllocations,
    isGlobalOptimum: false,
    note: 'Best candidate found by greedy + local-search heuristic; not a guaranteed global optimum.',
  };
}

module.exports = {
  allocateProduction,
  DEFAULT_WEIGHTS,
};
