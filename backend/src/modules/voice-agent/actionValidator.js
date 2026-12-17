const AppError = require('../../utils/AppError');

function validateToolArgs(schema = {}, rawArgs = {}) {
  if (rawArgs === null || typeof rawArgs !== 'object' || Array.isArray(rawArgs)) {
    throw new AppError('Tool arguments must be an object.', 400);
  }
  const clean = {};
  const properties = schema.properties || {};
  const required = schema.required || [];

  for (const reqKey of required) {
    if (rawArgs[reqKey] === undefined || rawArgs[reqKey] === null || rawArgs[reqKey] === '') {
      throw new AppError(`Missing required parameter: ${reqKey}`, 400);
    }
  }

  for (const [key, def] of Object.entries(properties)) {
    if (rawArgs[key] === undefined) continue;
    const val = rawArgs[key];
    if (def.type === 'string') {
      if (typeof val !== 'string') throw new AppError(`${key} must be a string.`, 400);
      clean[key] = val.trim().slice(0, def.maxLength || 300);
    } else if (def.type === 'number') {
      const num = Number(val);
      if (!Number.isFinite(num)) throw new AppError(`${key} must be a valid number.`, 400);
      if (def.min !== undefined && num < def.min) throw new AppError(`${key} must be >= ${def.min}.`, 400);
      clean[key] = num;
    } else if (def.type === 'boolean') {
      clean[key] = Boolean(val);
    }
  }
  return clean;
}

module.exports = { validateToolArgs };
