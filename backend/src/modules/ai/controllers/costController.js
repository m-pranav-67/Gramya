const { calculateProductionCost } = require('../services/costService');
const { validateCostRequest } = require('../validators/aiValidators');

async function handleCalculateCost(req, res, next) {
  try {
    const errors = validateCostRequest(req.body);
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const result = await calculateProductionCost(req.body);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  handleCalculateCost,
};
