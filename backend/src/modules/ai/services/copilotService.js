const tools = require('./copilotTools');
const { generateLLMExplanation } = require('./llmProvider');

function classifyIntent(question) {
  const q = question.toLowerCase();
  if (q.includes('risk') || q.includes('delay') || q.includes('attention') || q.includes('miss')) {
    return 'DELAY_RISK';
  }
  if (q.includes('material') || q.includes('procure') || q.includes('inventory') || q.includes('stock')) {
    return 'INVENTORY_SHORTAGE';
  }
  if (q.includes('cluster') || q.includes('capacity') || q.includes('unused')) {
    return 'CLUSTER_CAPACITY';
  }
  if (q.includes('allocate') || q.includes('plan') || q.includes('schedule')) {
    return 'ALLOCATION_PLAN';
  }
  if (q.includes('cost') || q.includes('profit') || q.includes('margin') || q.includes('revenue')) {
    return 'COST_AND_MARGIN';
  }
  if (q.includes('order') || q.includes('status') || q.includes('progress') || q.includes('complete')) {
    return 'ORDER_STATUS';
  }
  return 'GENERAL_OPERATIONS';
}

function buildRuleBasedAnswer(intent, data) {
  switch (intent) {
    case 'DELAY_RISK': {
      const risks = data.risks || [];
      if (risks.length === 0) return 'No active corporate orders found to evaluate delay risks.';
      const high = risks.filter((r) => r.riskClassification === 'HIGH RISK');
      return `Evaluated ${risks.length} order(s). ${high.length} order(s) are HIGH RISK. Top order: ${risks[0].orderId} (${risks[0].riskClassification}, score ${risks[0].riskScore}/100). ${risks[0].riskExplanation}`;
    }
    case 'INVENTORY_SHORTAGE': {
      const items = data.lowOrShortMaterials || [];
      if (items.length === 0) return 'All tracked materials are currently above their reorder levels.';
      return `${items.length} material(s) require procurement attention: ${items
        .map((m) => `${m.name} (available: ${m.availableQuantity}, reorder: ${m.reorderLevel})`)
        .join('; ')}.`;
    }
    case 'CLUSTER_CAPACITY': {
      const clusters = data.clusters || [];
      if (clusters.length === 0) return 'No artisan clusters found in the database.';
      return `Found ${clusters.length} cluster(s): ${clusters
        .map((c) => `${c.name} (${c.maxDailyCapacityUnits} units/day)`)
        .join(', ')}.`;
    }
    case 'COST_AND_MARGIN': {
      if (data.totalEstimatedProductionCost !== undefined) {
        return `Estimated production cost is ₹${data.totalEstimatedProductionCost}, expected revenue is ₹${data.totalRevenue}, gross profit is ₹${data.grossProfit} (${data.grossProfitMarginPercentage}% margin).`;
      }
      return 'Provide a productId and orderQuantity to calculate exact production cost and margin.';
    }
    case 'ORDER_STATUS': {
      const orders = data.orders || [];
      if (orders.length === 0) return 'No corporate orders found.';
      return `Found ${orders.length} order(s). Latest: ${orders[0].orderId} (${orders[0].quantity} units, status: ${orders[0].status}).`;
    }
    default:
      return 'Operational summary retrieved from KALAI360 ERP. Ask about delay risks, material procurement, cluster capacity, or order status for details.';
  }
}

async function queryCopilot({ question, context = {}, user = { userId: 'demo', role: 'MANAGER' } }, deps = {}) {
  const intent = classifyIntent(question);
  let verifiedData = {};
  const suggestedActions = [];

  if (intent === 'DELAY_RISK') {
    verifiedData = await tools.getProductionDelayRisks(deps);
    suggestedActions.push('Review high-risk orders in the Production Risk Dashboard.');
  } else if (intent === 'INVENTORY_SHORTAGE') {
    verifiedData = await tools.getInventoryShortages(deps);
    suggestedActions.push('Approve procurement requests for materials below reorder level.');
  } else if (intent === 'CLUSTER_CAPACITY') {
    verifiedData = await tools.getClusterCapacity(deps);
    suggestedActions.push('Run Capacity Optimisation to balance cluster workloads.');
  } else if (intent === 'COST_AND_MARGIN' && context.productId && context.orderQuantity) {
    verifiedData = await tools.calculateProductionCost(context, deps);
    suggestedActions.push('Verify selling price and material unit costs.');
  } else if (intent === 'ALLOCATION_PLAN' && context.productId && context.orderQuantity) {
    verifiedData = await tools.generateFulfilmentPlan(
      {
        productId: context.productId,
        requiredQuantity: context.orderQuantity,
        deliveryDeadlineDays: context.deliveryDeadlineDays || 15,
      },
      deps
    );
    suggestedActions.push('Review and approve the recommended cluster allocation.');
  } else {
    verifiedData = await tools.getOrderStatus(context.orderId, deps);
    suggestedActions.push('Check Order Feasibility or Delay Risks for detailed metrics.');
  }

  const llmResult = await generateLLMExplanation({ question, intent, verifiedData }, deps);

  const answer = llmResult.available
    ? llmResult.text
    : buildRuleBasedAnswer(intent, verifiedData);

  return {
    question,
    intent,
    requestedBy: user.userId,
    role: user.role,
    answer,
    supportingMetrics: verifiedData,
    suggestedActions,
    providerUsed: llmResult.available ? llmResult.model : 'RULE_BASED_FALLBACK',
    llmFallbackReason: llmResult.available ? null : llmResult.reason,
  };
}

module.exports = {
  queryCopilot,
  classifyIntent,
};
