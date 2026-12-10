const { allocateProduction } = require('../services/allocationService');
const { generateSchedule } = require('../services/schedulingService');
const { compareProductionPlans } = require('../services/planComparisonService');
const {
  validateOptimizationRequest,
  validateScheduleRequest,
} = require('../validators/optimizationValidators');

async function handleAllocate(req, res, next) {
  try {
    const errors = validateOptimizationRequest(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors });
    }
    const data = await allocateProduction(req.body);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function handleSchedule(req, res, next) {
  try {
    const errors = validateScheduleRequest(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors });
    }
    const data = await generateSchedule(req.body);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

async function handleFulfilmentPlan(req, res, next) {
  try {
    const errors = validateScheduleRequest(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors });
    }
    const allocation = await allocateProduction(req.body);
    const schedule = await generateSchedule({ ...req.body, allocationResult: allocation });
    return res.status(200).json({
      success: true,
      data: {
        allocation,
        schedule,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function handleReplan(req, res, next) {
  try {
    const errors = validateScheduleRequest(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors });
    }
    const allocation = await allocateProduction(req.body);
    const schedule = await generateSchedule({ ...req.body, allocationResult: allocation });
    return res.status(200).json({
      success: true,
      replanned: true,
      data: {
        allocation,
        schedule,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function handleComparePlans(req, res, next) {
  try {
    const errors = validateOptimizationRequest(req.body);
    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors });
    }
    const data = await compareProductionPlans(req.body);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  handleAllocate,
  handleSchedule,
  handleFulfilmentPlan,
  handleReplan,
  handleComparePlans,
};
