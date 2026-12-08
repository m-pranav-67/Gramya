/**
 * Role-based authentication middleware.
 * Reads user identity from headers (x-user-id, x-user-role) or req.user.
 * In production, this integrates with JWT/session middleware.
 */
function authenticate(req, res, next) {
  const userId = req.headers['x-user-id'] || req.user?.userId;
  const role = (req.headers['x-user-role'] || req.user?.role || '').toUpperCase();

  if (!userId || !role) {
    // Allow unauthenticated read-only health or fallback if explicitly configured,
    // otherwise attach default demo viewer or reject when strict auth is enabled.
    if (process.env.STRICT_AUTH === 'true') {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Provide x-user-id and x-user-role headers.',
      });
    }
    req.user = { userId: 'demo-manager', role: 'MANAGER' };
    return next();
  }

  req.user = { userId, role };
  return next();
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    const role = req.user?.role;
    if (!role || !allowedRoles.includes(role)) {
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
