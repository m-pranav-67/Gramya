const { calculateBOM } = require('../services/bomService');
const { validateBomRequest } = require('../validators/aiValidators');

async function handleCalculateBom(req, res, next) {
  try {
    const errors = validateBomRequest(req.body);
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const result = await calculateBOM(req.body);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  handleCalculateBom,
};
