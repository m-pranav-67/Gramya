function isPositiveNumber(val) {
  return typeof val === 'number' && Number.isFinite(val) && val > 0;
}

function validateOptimizationRequest(body) {
  const errors = [];
  if (!body || typeof body !== 'object') {
    return ['Request body must be a JSON object.'];
  }

  if (!body.productId || typeof body.productId !== 'string') {
    errors.push('productId is required and must be a string.');
  }

  const qty = body.requiredQuantity ?? body.orderQuantity;
  if (!isPositiveNumber(qty)) {
    errors.push('requiredQuantity (or orderQuantity) is required and must be a positive number.');
  }

  if (!isPositiveNumber(body.deliveryDeadlineDays)) {
    errors.push('deliveryDeadlineDays is required and must be a positive number.');
  }

  if (body.weights !== undefined) {
    if (typeof body.weights !== 'object' || body.weights === null) {
      errors.push('weights must be an object with numeric W1, W2, W3, W4.');
    }
  }

  return errors;
}

function validateScheduleRequest(body) {
  const errors = validateOptimizationRequest(body);
  if (body && body.startDate !== undefined && Number.isNaN(Date.parse(body.startDate))) {
    errors.push('startDate, when provided, must be a valid ISO date string.');
  }
  return errors;
}

module.exports = {
  validateOptimizationRequest,
  validateScheduleRequest,
};
