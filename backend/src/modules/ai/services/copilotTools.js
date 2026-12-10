const { Type } = require('@google/genai');
const CorporateOrder = require('../../../models/CorporateOrder');
const ProductionTask = require('../../../models/ProductionTask');
const Cluster = require('../../../models/Cluster');
const Artisan = require('../../../models/Artisan');
const Inventory = require('../../../models/Inventory');
const Material = require('../../../models/Material');
const { calculateBOM } = require('./bomService');
const { analyzeMaterialRequirements } = require('./materialService');
const { calculateProductionCost } = require('./costService');
const { analyzeOrderFeasibility } = require('./feasibilityService');
const { getDelayRisksForOrders } = require('./delayRiskService');
const { allocateProduction } = require('../../optimization/services/allocationService');
const { compareProductionPlans } = require('../../optimization/services/planComparisonService');
const { generateSchedule } = require('../../optimization/services/schedulingService');

const functionDeclarations = [
  {
    name: 'getInventoryStatus',
    description: 'Get current inventory levels for all raw materials and packaging items.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'getMaterialShortages',
    description: 'Identify materials whose available inventory is at or below reorder level.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'calculateBOM',
    description: 'Calculate Bill of Materials (BOM) requirements, shortages, and costs for a product and order quantity.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productId: { type: Type.STRING, description: 'Product ID (e.g. PROD-HAMPER-001)' },
        orderQuantity: { type: Type.NUMBER, description: 'Number of units to manufacture' },
      },
      required: ['productId', 'orderQuantity'],
    },
  },
  {
    name: 'getMaterialProcurementRecommendations',
    description: 'Analyze material requirements for an order and return procurement recommendations with lead times.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productId: { type: Type.STRING },
        orderQuantity: { type: Type.NUMBER },
        deliveryDeadlineDays: { type: Type.NUMBER },
      },
      required: ['productId', 'orderQuantity'],
    },
  },
  {
    name: 'calculateProductionCost',
    description: 'Calculate raw material, artisan labour, packaging, total cost, revenue, gross profit, and margin.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productId: { type: Type.STRING },
        orderQuantity: { type: Type.NUMBER },
        sellingPricePerUnit: { type: Type.NUMBER },
      },
      required: ['productId', 'orderQuantity'],
    },
  },
  {
    name: 'checkProductionFeasibility',
    description: 'Evaluate whether a corporate order is FEASIBLE, FEASIBLE_WITH_RISK, or INFEASIBLE.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productId: { type: Type.STRING },
        orderQuantity: { type: Type.NUMBER },
        deliveryDeadlineDays: { type: Type.NUMBER },
      },
      required: ['productId', 'orderQuantity', 'deliveryDeadlineDays'],
    },
  },
  {
    name: 'generateProductionAllocation',
    description: 'Run the optimisation engine to allocate production across clusters and artisans.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productId: { type: Type.STRING },
        requiredQuantity: { type: Type.NUMBER },
        deliveryDeadlineDays: { type: Type.NUMBER },
      },
      required: ['productId', 'requiredQuantity', 'deliveryDeadlineDays'],
    },
  },
  {
    name: 'compareProductionPlans',
    description: 'Compare COST_FIRST, CAPACITY_FIRST, and BALANCED production plans.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productId: { type: Type.STRING },
        requiredQuantity: { type: Type.NUMBER },
        deliveryDeadlineDays: { type: Type.NUMBER },
      },
      required: ['productId', 'requiredQuantity', 'deliveryDeadlineDays'],
    },
  },
  {
    name: 'generateProductionSchedule',
    description: 'Generate a non-overlapping artisan production schedule with start and completion dates.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productId: { type: Type.STRING },
        requiredQuantity: { type: Type.NUMBER },
        deliveryDeadlineDays: { type: Type.NUMBER },
        startDate: { type: Type.STRING, description: 'ISO date YYYY-MM-DD' },
      },
      required: ['productId', 'requiredQuantity', 'deliveryDeadlineDays'],
    },
  },
  {
    name: 'getProductionDelayRisks',
    description: 'Get rule-based delay risk scores and classifications for corporate orders.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'getClusterCapacity',
    description: 'Get daily production capacity and active artisan counts for all clusters.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'getArtisanAvailability',
    description: 'Get active artisans, their skills, daily capacity, and current workload.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'getCorporateOrderStatus',
    description: 'Get corporate orders and their current status.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        orderId: { type: Type.STRING, description: 'Optional specific order ID' },
      },
    },
  },
  {
    name: 'getProductionStatus',
    description: 'Get current production tasks, completed vs planned units, and status breakdown.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'getOperationalSummary',
    description: 'Get a combined summary of orders, cluster capacity, and material shortages.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
];

async function getInventoryStatus(args, deps = {}) {
  const MaterialModel = deps.Material || Material;
  const InventoryModel = deps.Inventory || Inventory;
  const [materials, inventory] = await Promise.all([
    deps.materialDocs ? Promise.resolve(deps.materialDocs) : MaterialModel.find({}).lean(),
    deps.inventoryDocs ? Promise.resolve(deps.inventoryDocs) : InventoryModel.find({}).lean(),
  ]);
  const invMap = new Map(inventory.map((i) => [i.materialId, i.availableQuantity]));
  return {
    items: materials.map((m) => ({
      materialId: m.materialId,
      name: m.name,
      unit: m.unit,
      availableQuantity: invMap.get(m.materialId) ?? 0,
      reorderLevel: m.reorderLevel,
    })),
  };
}

async function getMaterialShortages(args, deps = {}) {
  const status = await getInventoryStatus(args, deps);
  const lowOrShort = status.items.filter((m) => m.availableQuantity <= m.reorderLevel);
  return { lowOrShortMaterials: lowOrShort };
}

async function getClusterCapacity(args, deps = {}) {
  const ClusterModel = deps.Cluster || Cluster;
  const clusters = deps.clusters || (await ClusterModel.find({}).lean());
  return {
    clusters: clusters.map((c) => ({
      clusterId: c.clusterId,
      name: c.name,
      maxDailyCapacityUnits: c.maxDailyCapacityUnits,
      activeArtisanCount: c.activeArtisanCount,
    })),
  };
}

async function getArtisanAvailability(args, deps = {}) {
  const ArtisanModel = deps.Artisan || Artisan;
  const artisans = deps.artisans || (await ArtisanModel.find({ isActive: true }).lean());
  return {
    activeArtisansCount: artisans.length,
    artisans: artisans.slice(0, 25).map((a) => ({
      artisanId: a.artisanId,
      clusterId: a.clusterId,
      skills: a.skills,
      dailyCapacityUnits: a.dailyCapacityUnits,
      currentWorkloadUnits: a.currentWorkloadUnits || 0,
    })),
  };
}

async function getCorporateOrderStatus(args = {}, deps = {}) {
  const OrderModel = deps.CorporateOrder || CorporateOrder;
  const query = args.orderId
    ? { $or: [{ orderId: args.orderId }, { orderNumber: args.orderId }] }
    : {};
  const rawOrders = deps.orders || (await OrderModel.find(query).sort({ createdAt: -1 }).limit(20).lean());
  const orders = rawOrders.map((o) => {
    const lineItemsQty = Array.isArray(o.lineItems)
      ? o.lineItems.reduce((sum, li) => sum + (Number(li.quantity) || 0), 0)
      : 0;
    const totalQuantity = o.quantity ?? lineItemsQty;
    const displayOrderId = o.orderNumber || o.orderId || String(o._id || 'UNKNOWN');
    return {
      ...o,
      displayOrderId,
      totalQuantity,
      buyer: o.buyerName || o.clientName || 'N/A',
    };
  });
  return { orders };
}

async function getProductionStatus(args = {}, deps = {}) {
  const TaskModel = deps.ProductionTask || ProductionTask;
  const rawTasks =
    deps.productionTasks ||
    (await TaskModel.find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('order', 'orderNumber orderId')
      .populate('cluster', 'name')
      .lean());
  const byStatus = {};
  let totalPlannedUnits = 0;
  let totalCompletedUnits = 0;
  const tasks = rawTasks.map((t) => {
    const status = t.status || 'UNKNOWN';
    byStatus[status] = (byStatus[status] || 0) + 1;
    const qty = Number(t.quantity) || 0;
    const completed = Number(t.completedQuantity) || 0;
    totalPlannedUnits += qty;
    totalCompletedUnits += completed;
    return {
      id: String(t._id || ''),
      orderNumber: t.order?.orderNumber || t.order?.orderId || 'N/A',
      clusterName: t.cluster?.name || 'Unassigned',
      quantity: qty,
      completedQuantity: completed,
      status,
    };
  });
  return {
    totalTasks: tasks.length,
    totalPlannedUnits,
    totalCompletedUnits,
    byStatus,
    tasks: tasks.slice(0, 10),
  };
}

async function getOperationalSummary(args, deps = {}) {
  const [ordersRes, clustersRes, shortagesRes] = await Promise.all([
    getCorporateOrderStatus({}, deps),
    getClusterCapacity({}, deps),
    getMaterialShortages({}, deps),
  ]);
  return {
    totalOrders: ordersRes.orders.length,
    orders: ordersRes.orders.slice(0, 5),
    clusters: clustersRes.clusters,
    materialShortagesCount: shortagesRes.lowOrShortMaterials.length,
    lowOrShortMaterials: shortagesRes.lowOrShortMaterials,
  };
}

const toolExecutors = {
  getInventoryStatus,
  getMaterialShortages,
  calculateBOM: (args, deps) => calculateBOM(args, deps),
  getMaterialProcurementRecommendations: (args, deps) => analyzeMaterialRequirements(args, deps),
  calculateProductionCost: (args, deps) => calculateProductionCost(args, deps),
  checkProductionFeasibility: (args, deps) => analyzeOrderFeasibility(args, deps),
  generateProductionAllocation: (args, deps) => allocateProduction(args, deps),
  compareProductionPlans: (args, deps) => compareProductionPlans(args, deps),
  generateProductionSchedule: (args, deps) => generateSchedule(args, deps),
  getProductionDelayRisks: (args, deps) => getDelayRisksForOrders(deps).then((risks) => ({ risks })),
  getClusterCapacity,
  getArtisanAvailability,
  getCorporateOrderStatus,
  getProductionStatus,
  getOperationalSummary,
};

async function executeTool(name, args = {}, deps = {}) {
  const executor = toolExecutors[name];
  if (!executor) {
    return { error: `Unauthorized or unknown tool: ${name}` };
  }
  try {
    return await executor(args || {}, deps);
  } catch (err) {
    return { error: err.message || 'Tool execution failed' };
  }
}

module.exports = {
  functionDeclarations,
  executeTool,
  toolExecutors,
};
