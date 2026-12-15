const CorporateOrder = require('../../models/CorporateOrder');
const Cluster = require('../../models/Cluster');
const Artisan = require('../../models/Artisan');
const ProductBatch = require('../../models/ProductBatch');
const QualityInspection = require('../../models/QualityInspection');
const { analyzeOrderFeasibility } = require('../ai/services/feasibilityService');
const { calculateBOM } = require('../ai/services/bomService');
const AppError = require('../../utils/AppError');

const MCP_TOOLS = [
  {
    name: 'get_order_details',
    description: 'Retrieve read-only corporate order details by orderNumber within the caller scope.',
    inputSchema: {
      type: 'object',
      properties: { orderNumber: { type: 'string' } },
      required: ['orderNumber'],
    },
  },
  {
    name: 'get_order_feasibility',
    description: 'Run read-only BOM, inventory, and cluster capacity feasibility for an order.',
    inputSchema: {
      type: 'object',
      properties: { orderNumber: { type: 'string' } },
      required: ['orderNumber'],
    },
  },
  {
    name: 'get_cluster_capacity',
    description: 'Retrieve daily capacity and active artisan counts for a cluster.',
    inputSchema: {
      type: 'object',
      properties: { clusterId: { type: 'string' } },
    },
  },
  {
    name: 'get_artisan_capabilities',
    description: 'Retrieve active artisan skills and capacity within a cluster (no PII).',
    inputSchema: {
      type: 'object',
      properties: { clusterId: { type: 'string' } },
    },
  },
  {
    name: 'get_inventory_for_order',
    description: 'Retrieve BOM material requirements and inventory availability for an order.',
    inputSchema: {
      type: 'object',
      properties: { orderNumber: { type: 'string' } },
      required: ['orderNumber'],
    },
  },
  {
    name: 'get_batch_quality_status',
    description: 'Retrieve production batch and quality inspection status for an order.',
    inputSchema: {
      type: 'object',
      properties: { orderNumber: { type: 'string' } },
      required: ['orderNumber'],
    },
  },
];

function assertOrderScope(order, user) {
  if (!order) throw new AppError('Order not found.', 404);
  if (user.role === 'CORPORATE_BUYER' && String(order.buyer) !== String(user._id)) {
    throw new AppError('You do not have permission to access this order.', 403);
  }
  if (['CLUSTER_MANAGER', 'QUALITY_INSPECTOR'].includes(user.role)) {
    if (!user.cluster || String(order.cluster) !== String(user.cluster)) {
      throw new AppError('You do not have permission to access orders outside your cluster.', 403);
    }
  }
}

function assertClusterScope(clusterId, user) {
  if (['CLUSTER_MANAGER', 'QUALITY_INSPECTOR'].includes(user.role)) {
    if (!user.cluster) throw new AppError('Your account is not assigned to a cluster.', 403);
    if (clusterId && String(clusterId) !== String(user.cluster)) {
      throw new AppError('You do not have permission to access another cluster.', 403);
    }
    return String(user.cluster);
  }
  return clusterId || null;
}

async function findOrderByNumber(orderNumber, deps = {}) {
  if (!orderNumber || typeof orderNumber !== 'string' || !orderNumber.trim()) {
    throw new AppError('orderNumber is required.', 400);
  }
  const OrderModel = deps.CorporateOrder || CorporateOrder;
  const normalized = orderNumber.trim().toUpperCase();
  return OrderModel.findOne({ $or: [{ orderNumber: normalized }, { orderId: orderNumber.trim() }] }).lean();
}

const toolHandlers = {
  async get_order_details({ orderNumber }, user, deps = {}) {
    const order = await findOrderByNumber(orderNumber, deps);
    assertOrderScope(order, user);
    const qty = order.quantity ?? (Array.isArray(order.lineItems) ? order.lineItems.reduce((s, l) => s + (l.quantity || 0), 0) : 0);
    return {
      orderNumber: order.orderNumber || order.orderId,
      status: order.status,
      quantity: qty,
      dueDate: order.dueDate || null,
      cluster: order.cluster ? String(order.cluster) : null,
      orderValue: order.orderValue ?? null,
    };
  },

  async get_order_feasibility({ orderNumber }, user, deps = {}) {
    const order = await findOrderByNumber(orderNumber, deps);
    assertOrderScope(order, user);
    const qty = order.quantity ?? (Array.isArray(order.lineItems) ? order.lineItems.reduce((s, l) => s + (l.quantity || 0), 0) : 0);
    const productId = order.productId || (order.lineItems?.[0]?.product ? String(order.lineItems[0].product) : 'CUSTOM');
    const deadlineDays = order.deliveryDeadlineDays || 15;
    return analyzeOrderFeasibility({ productId, orderQuantity: qty || 1, deliveryDeadlineDays: deadlineDays }, deps);
  },

  async get_cluster_capacity({ clusterId } = {}, user, deps = {}) {
    const scopedId = assertClusterScope(clusterId, user);
    const ClusterModel = deps.Cluster || Cluster;
    const query = scopedId ? { _id: scopedId } : {};
    const clusters = await ClusterModel.find(query).select('name region maxDailyCapacityUnits activeArtisanCount isActive').lean();
    return { clusters };
  },

  async get_artisan_capabilities({ clusterId } = {}, user, deps = {}) {
    const scopedId = assertClusterScope(clusterId, user);
    const ArtisanModel = deps.Artisan || Artisan;
    const query = { isActive: true, ...(scopedId ? { cluster: scopedId } : {}) };
    const artisans = await ArtisanModel.find(query)
      .select('name cluster skills skillLevel dailyCapacityUnits currentWorkloadUnits status')
      .limit(50)
      .lean();
    return { count: artisans.length, artisans };
  },

  async get_inventory_for_order({ orderNumber }, user, deps = {}) {
    const order = await findOrderByNumber(orderNumber, deps);
    assertOrderScope(order, user);
    const qty = order.quantity ?? (Array.isArray(order.lineItems) ? order.lineItems.reduce((s, l) => s + (l.quantity || 0), 0) : 0);
    const productId = order.productId || (order.lineItems?.[0]?.product ? String(order.lineItems[0].product) : 'CUSTOM');
    return calculateBOM({ productId, orderQuantity: qty || 1 }, deps);
  },

  async get_batch_quality_status({ orderNumber }, user, deps = {}) {
    const order = await findOrderByNumber(orderNumber, deps);
    assertOrderScope(order, user);
    const BatchModel = deps.ProductBatch || ProductBatch;
    const InspectionModel = deps.QualityInspection || QualityInspection;
    const batches = await BatchModel.find({ order: order._id }).select('batchNumber quantity status producedAt').lean();
    const inspections = await InspectionModel.find({ batch: { $in: batches.map((b) => b._id) } })
      .select('batch result inspectedAt')
      .lean();
    return { orderNumber: order.orderNumber || order.orderId, batches, inspections };
  },
};

async function callMcpTool(name, args = {}, user, deps = {}) {
  const handler = toolHandlers[name];
  if (!handler) {
    throw new AppError(`Unknown MCP tool: ${name}`, 400);
  }
  return handler(args || {}, user, deps);
}

module.exports = { MCP_TOOLS, callMcpTool };
