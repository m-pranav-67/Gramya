const { analyzeOrderFeasibility } = require('../services/feasibilityService');
const { validateFeasibilityRequest } = require('../validators/aiValidators');

async function handleAnalyzeFeasibility(req, res, next) {
  try {
    const errors = validateFeasibilityRequest(req.body);
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const result = await analyzeOrderFeasibility(req.body);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  handleAnalyzeFeasibility,
};
