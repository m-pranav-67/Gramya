function isPositiveNumber(val) {
  return typeof val === 'number' && Number.isFinite(val) && val > 0;
}

function isNonNegativeNumber(val) {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

function validateBomRequest(body) {
  const errors = [];
  if (!body || typeof body !== 'object') {
    return ['Request body must be a JSON object.'];
  }

  if (!body.productId || typeof body.productId !== 'string') {
    errors.push('productId is required and must be a string.');
  }

  if (!isPositiveNumber(body.orderQuantity)) {
    errors.push('orderQuantity is required and must be a positive number.');
  }

  if (body.materials !== undefined) {
    if (!Array.isArray(body.materials) || body.materials.length === 0) {
      errors.push('materials, when provided, must be a non-empty array.');
    } else {
      body.materials.forEach((item, idx) => {
        if (!item.materialId || typeof item.materialId !== 'string') {
          errors.push(`materials[${idx}].materialId is required.`);
        }
        if (!isNonNegativeNumber(item.quantityPerUnit)) {
          errors.push(`materials[${idx}].quantityPerUnit must be a non-negative number.`);
        }
        if (
          item.wastagePercentage !== undefined &&
          (!isNonNegativeNumber(item.wastagePercentage) || item.wastagePercentage > 100)
        ) {
          errors.push(`materials[${idx}].wastagePercentage must be between 0 and 100.`);
        }
      });
    }
  }

  return errors;
}

function validateCostRequest(body) {
  const errors = [];
  if (!body || typeof body !== 'object') {
    return ['Request body must be a JSON object.'];
  }

  if (!isPositiveNumber(body.orderQuantity)) {
    errors.push('orderQuantity is required and must be a positive number.');
  }

  if (body.sellingPricePerUnit !== undefined && !isNonNegativeNumber(body.sellingPricePerUnit)) {
    errors.push('sellingPricePerUnit must be a non-negative number.');
  }

  if (body.labourCostPerUnit !== undefined && !isNonNegativeNumber(body.labourCostPerUnit)) {
    errors.push('labourCostPerUnit must be a non-negative number.');
  }

  if (body.packagingCostPerUnit !== undefined && !isNonNegativeNumber(body.packagingCostPerUnit)) {
    errors.push('packagingCostPerUnit must be a non-negative number.');
  }

  if (body.otherExpenses !== undefined && !isNonNegativeNumber(body.otherExpenses)) {
    errors.push('otherExpenses must be a non-negative number.');
  }

  return errors;
}

function validateFeasibilityRequest(body) {
  const errors = [];
  if (!body || typeof body !== 'object') {
    return ['Request body must be a JSON object.'];
  }

  if (!body.productId || typeof body.productId !== 'string') {
    errors.push('productId is required and must be a string.');
  }

  if (!isPositiveNumber(body.orderQuantity)) {
    errors.push('orderQuantity is required and must be a positive number.');
  }

  if (!isPositiveNumber(body.deliveryDeadlineDays)) {
    errors.push('deliveryDeadlineDays is required and must be a positive number.');
  }

  if (body.sellingPricePerUnit !== undefined && !isNonNegativeNumber(body.sellingPricePerUnit)) {
    errors.push('sellingPricePerUnit must be a non-negative number.');
  }

  return errors;
}

module.exports = {
  validateBomRequest,
  validateCostRequest,
  validateFeasibilityRequest,
};
