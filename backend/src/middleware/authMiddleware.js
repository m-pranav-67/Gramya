const jwtAuthenticate = require('./authenticate');

const MANAGER_EQUIVALENTS = new Set(['SUPER_ADMIN', 'CLUSTER_MANAGER', 'PROCUREMENT_MANAGER']);

/**
 * Unified JWT authentication middleware for AI & Optimization routes.
 * Delegates to core JWT `authenticate.js` — never trusts x-user-id / x-user-role headers
 * and never falls back to a demo user.
 */
function authenticate(req, res, next) {
  return jwtAuthenticate(req, res, next);
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    const role = req.user?.role;
    const isAllowed =
      role &&
      (allowedRoles.includes(role) ||
        (allowedRoles.includes('MANAGER') && MANAGER_EQUIVALENTS.has(role)));

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }
    return next();
  };
}

module.exports = {
  authenticate,
  authorizeRoles,
};
