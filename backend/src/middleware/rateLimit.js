/**
 * Lightweight in-memory fixed-window rate limiter middleware.
 */
function createRateLimiter({ windowMs = 60_000, max = 60, message = "Too many requests. Please try again later." } = {}) {
  const hits = new Map();

  return function rateLimiter(req, res, next) {
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({
        success: false,
        message,
        data: null,
      });
    }

    return next();
  };
}

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  message: "Too many authentication attempts. Please try again later.",
});

const aiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: Number(process.env.AI_RATE_LIMIT_MAX) || 30,
  message: "Too many AI requests. Please slow down and try again.",
});

module.exports = { createRateLimiter, authLimiter, aiLimiter };
