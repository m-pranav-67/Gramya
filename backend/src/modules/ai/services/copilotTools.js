const CorporateOrder = require('../../../models/CorporateOrder');
const Cluster = require('../../../models/Cluster');
const Inventory = require('../../../models/Inventory');
const Material = require('../../../models/Material');
const { calculateProductionCost } = require('./costService');
const { getDelayRisksForOrders } = require('./delayRiskService');
const { allocateProduction } = require('../../optimization/services/allocationService');
const { compareProductionPlans } = require('../../optimization/services/planComparisonService');

/**
 * Controlled AI tools: read-only, scoped queries and verified service calls.
 * The LLM never has unrestricted MongoDB access.
 */
async function getOrderStatus(orderId, deps = {}) {
  const OrderModel = deps.CorporateOrder || CorporateOrder;
  const query = orderId ? { orderId } : {};
  const orders = deps.orders || (await OrderModel.find(query).limit(20).lean());
  return { orders };
}

async function getClusterCapacity(deps = {}) {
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

async function getInventoryShortages(deps = {}) {
  const MaterialModel = deps.Material || Material;
  const InventoryModel = deps.Inventory || Inventory;

  const [materials, inventory] = await Promise.all([
    deps.materialDocs ? Promise.resolve(deps.materialDocs) : MaterialModel.find({}).lean(),
    deps.inventoryDocs ? Promise.resolve(deps.inventoryDocs) : InventoryModel.find({}).lean(),
  ]);

  const invMap = new Map(inventory.map((i) => [i.materialId, i.availableQuantity]));
  const lowOrShort = materials
    .map((m) => {
      const available = invMap.get(m.materialId) ?? 0;
      return {
        materialId: m.materialId,
        name: m.name,
        availableQuantity: available,
        reorderLevel: m.reorderLevel,
        needsProcurement: available <= m.reorderLevel,
      };
    })
    .filter((m) => m.needsProcurement);

  return { lowOrShortMaterials: lowOrShort };
}

async function getProductionDelayRisks(deps = {}) {
  const risks = await getDelayRisksForOrders(deps);
  return { risks };
}

async function getProductionProgress(deps = {}) {
  const OrderModel = deps.CorporateOrder || CorporateOrder;
  const orders = deps.orders || (await OrderModel.find({}).lean());
  const byStatus = orders.reduce((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {});
  return { totalOrders: orders.length, byStatus };
}

module.exports = {
  getOrderStatus,
  getClusterCapacity,
  getInventoryShortages,
  getProductionDelayRisks,
  calculateProductionCost,
  generateFulfilmentPlan: allocateProduction,
  compareProductionPlans,
  getProductionProgress,
};
