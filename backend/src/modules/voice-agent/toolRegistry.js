const ProductionTask = require('../../models/ProductionTask');
const ArtisanEarning = require('../../models/ArtisanEarning');
const ArtisanAttendance = require('../../models/ArtisanAttendance');
const Procurement = require('../../models/Procurement');
const AppError = require('../../utils/AppError');

const TOOLS = {
  get_my_tasks: {
    name: 'get_my_tasks',
    riskCategory: 'AUTO',
    allowedRoles: ['ARTISAN', 'CLUSTER_MANAGER', 'SUPER_ADMIN'],
    schema: { type: 'object', properties: {} },
    async handler(args, actor, deps = {}) {
      const TaskModel = deps.ProductionTask || ProductionTask;
      const terminalStatuses = ['COMPLETED', 'CANCELLED', 'REJECTED', 'CLOSED'];
      const query = actor.role === 'ARTISAN'
        ? { artisan: actor.artisanId, status: { $nin: terminalStatuses } }
        : actor.role === 'CLUSTER_MANAGER'
          ? { cluster: actor.clusterId, status: { $nin: terminalStatuses } }
          : { status: { $nin: terminalStatuses } };
      let cursor = TaskModel.find(query)
        .select('order product quantity completedQuantity status dueDate')
        .sort({ createdAt: -1 })
        .limit(20);
      if (typeof cursor.populate === 'function') {
        cursor = cursor.populate('product', 'name sku').populate('order', 'orderNumber');
      }
      const rawTasks = await cursor.lean();
      const tasks = rawTasks.map((t) => {
        const qty = t.quantity ?? 0;
        const done = t.completedQuantity ?? 0;
        return {
          _id: t._id,
          productName: t.product?.name || 'Production task',
          orderNumber: t.order?.orderNumber || null,
          quantity: qty,
          completedQuantity: done,
          remainingQuantity: Math.max(0, qty - done),
          status: t.status || 'ACTIVE',
          dueDate: t.dueDate || null,
        };
      });
      return { count: tasks.length, tasks };
    },
  },

  get_my_earnings: {
    name: 'get_my_earnings',
    riskCategory: 'AUTO',
    allowedRoles: ['ARTISAN', 'CLUSTER_MANAGER', 'SUPER_ADMIN'],
    schema: { type: 'object', properties: {} },
    async handler(args, actor, deps = {}) {
      const EarningModel = deps.ArtisanEarning || ArtisanEarning;
      const query = actor.role === 'ARTISAN'
        ? { artisan: actor.artisanId }
        : actor.role === 'CLUSTER_MANAGER'
          ? { cluster: actor.clusterId }
          : {};
      const earnings = await EarningModel.find(query)
        .select('units amount status paidAt createdAt')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean();
      const totalAmount = earnings.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      return { count: earnings.length, totalAmount, earnings };
    },
  },

  get_my_attendance: {
    name: 'get_my_attendance',
    riskCategory: 'AUTO',
    allowedRoles: ['ARTISAN', 'CLUSTER_MANAGER', 'SUPER_ADMIN'],
    schema: { type: 'object', properties: {} },
    async handler(args, actor, deps = {}) {
      const AttModel = deps.ArtisanAttendance || ArtisanAttendance;
      const query = actor.role === 'ARTISAN'
        ? { artisan: actor.artisanId }
        : actor.role === 'CLUSTER_MANAGER'
          ? { cluster: actor.clusterId }
          : {};
      const records = await AttModel.find(query)
        .select('date status unitsCompleted notes')
        .sort({ date: -1 })
        .limit(15)
        .lean();
      return { count: records.length, records };
    },
  },

  get_my_payment_status: {
    name: 'get_my_payment_status',
    riskCategory: 'AUTO',
    allowedRoles: ['ARTISAN', 'CLUSTER_MANAGER', 'SUPER_ADMIN'],
    schema: { type: 'object', properties: {} },
    async handler(args, actor, deps = {}) {
      const EarningModel = deps.ArtisanEarning || ArtisanEarning;
      const query = actor.role === 'ARTISAN'
        ? { artisan: actor.artisanId }
        : actor.role === 'CLUSTER_MANAGER'
          ? { cluster: actor.clusterId }
          : {};
      const items = await EarningModel.find(query).select('amount status paidAt').sort({ createdAt: -1 }).limit(10).lean();
      const pending = items.filter((i) => i.status !== 'PAID').reduce((s, i) => s + (i.amount || 0), 0);
      const paid = items.filter((i) => i.status === 'PAID').reduce((s, i) => s + (i.amount || 0), 0);
      return { pendingAmount: pending, paidAmount: paid, recent: items };
    },
  },

  mark_my_attendance: {
    name: 'mark_my_attendance',
    riskCategory: 'AUTO',
    allowedRoles: ['ARTISAN'],
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', maxLength: 20 },
        notes: { type: 'string', maxLength: 200 },
      },
    },
    async handler(args, actor, deps = {}) {
      const AttModel = deps.ArtisanAttendance || ArtisanAttendance;
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      const existing = await AttModel.findOne({ artisan: actor.artisanId, date: today }).lean();
      if (existing) {
        throw new AppError('Attendance is already marked for today.', 409);
      }
      const record = await AttModel.create({
        artisan: actor.artisanId,
        cluster: actor.artisanClusterId,
        date: today,
        status: ['PRESENT', 'HALF_DAY', 'ABSENT'].includes(args.status) ? args.status : 'PRESENT',
        notes: args.notes || 'Marked via Voice Assistant',
        recordedBy: actor.userId,
      });
      return { attendanceId: String(record._id), date: today.toISOString().slice(0, 10), status: record.status };
    },
  },

  update_my_task_progress: {
    name: 'update_my_task_progress',
    riskCategory: 'AUTO',
    allowedRoles: ['ARTISAN'],
    schema: {
      type: 'object',
      properties: {
        taskId: { type: 'string', maxLength: 64 },
        completedQuantity: { type: 'number', min: 0 },
      },
      required: ['completedQuantity'],
    },
    async handler(args, actor, deps = {}) {
      const TaskModel = deps.ProductionTask || ProductionTask;
      const query = args.taskId
        ? { _id: args.taskId, artisan: actor.artisanId }
        : { artisan: actor.artisanId, status: { $in: ['ACTIVE', 'IN_PROGRESS'] } };
      const task = await TaskModel.findOne(query).sort({ createdAt: -1 });
      if (!task) {
        throw new AppError('No eligible assigned task found.', 404);
      }
      if (!['ACTIVE', 'IN_PROGRESS'].includes(task.status)) {
        throw new AppError('Task is not in an updatable state.', 409);
      }
      if (args.completedQuantity > task.quantity) {
        throw new AppError(`Completed quantity cannot exceed ${task.quantity}.`, 400);
      }
      task.completedQuantity = args.completedQuantity;
      if (task.completedQuantity >= task.quantity) {
        task.status = 'COMPLETED';
      } else if (task.completedQuantity > 0) {
        task.status = 'IN_PROGRESS';
      }
      await task.save();
      return { taskId: String(task._id), completedQuantity: task.completedQuantity, quantity: task.quantity, status: task.status };
    },
  },

  request_new_task: {
    name: 'request_new_task',
    riskCategory: 'AUTO',
    allowedRoles: ['ARTISAN'],
    schema: {
      type: 'object',
      properties: { notes: { type: 'string', maxLength: 200 } },
    },
    async handler(args, actor) {
      return {
        requested: true,
        artisanId: actor.artisanId,
        notes: args.notes || 'Requested additional production work via Voice Assistant.',
      };
    },
  },

  create_material_shortage_request: {
    name: 'create_material_shortage_request',
    riskCategory: 'AUTO',
    allowedRoles: ['ARTISAN', 'CLUSTER_MANAGER', 'PROCUREMENT_MANAGER', 'SUPER_ADMIN'],
    schema: {
      type: 'object',
      properties: {
        materialName: { type: 'string', maxLength: 120 },
        quantity: { type: 'number', min: 1 },
        unit: { type: 'string', maxLength: 30 },
        notes: { type: 'string', maxLength: 200 },
      },
      required: ['materialName', 'quantity'],
    },
    async handler(args, actor, deps = {}) {
      const ProcModel = deps.Procurement || Procurement;
      const clusterId = actor.artisanClusterId || actor.clusterId;
      if (!clusterId) {
        throw new AppError('Cluster is required to create a material shortage request.', 400);
      }
      const pr = await ProcModel.create({
        requestNumber: `PR-${Date.now().toString(36).toUpperCase()}`,
        cluster: clusterId,
        materialName: args.materialName,
        quantity: args.quantity,
        unit: args.unit || 'units',
        estimatedUnitCost: 0,
        requestedBy: actor.userId,
        notes: args.notes || 'Submitted via Voice Assistant',
      });
      return { requestNumber: pr.requestNumber, materialName: pr.materialName, quantity: pr.quantity, status: pr.status };
    },
  },
};

module.exports = { TOOLS };
