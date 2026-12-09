const { allocateProduction } = require('./allocationService');

/**
 * Generates and compares multiple candidate production plans
 * (Cost-Minimized, Speed-Minimized, Balanced-Workload).
 */
async function compareProductionPlans(input, deps = {}) {
  const strategies = ['COST_FIRST', 'CAPACITY_FIRST', 'BALANCED'];

  const plans = await Promise.all(
    strategies.map(async (strategy) => {
      const result = await allocateProduction({ ...input, strategy }, deps);
      return {
        planName: strategy,
        feasible: result.feasible,
        totalProductionCost: result.estimatedTotalProductionCost ?? null,
        estimatedCompletionDays: result.estimatedCompletionDurationDays ?? null,
        objectiveScore: result.objectiveScore ?? null,
        clusterCount: result.clusterAllocations?.length ?? 0,
        artisanCount: result.artisanAllocations?.length ?? 0,
        allocation: result,
      };
    })
  );

  const feasiblePlans = plans.filter((p) => p.feasible);

  if (feasiblePlans.length === 0) {
    return {
      feasible: false,
      recommendedPlan: null,
      plans,
      explanation: 'No feasible candidate plan found under current hard constraints.',
      isGlobalOptimum: false,
    };
  }

  feasiblePlans.sort(
    (a, b) => (a.objectiveScore?.totalScore ?? Infinity) - (b.objectiveScore?.totalScore ?? Infinity)
  );

  const recommended = feasiblePlans[0];

  return {
    feasible: true,
    recommendedPlan: recommended.planName,
    explanation: `Selected ${recommended.planName} because it achieved the lowest combined objective score (${recommended.objectiveScore.totalScore}) across cost, deadline risk, workload balance, and cluster utilisation.`,
    isGlobalOptimum: false,
    note: 'Comparison is based on heuristic candidate plans; not a guaranteed global optimum.',
    plans: plans.map(({ allocation, ...summary }) => summary),
    recommendedAllocation: recommended.allocation,
  };
}

module.exports = {
  compareProductionPlans,
};
