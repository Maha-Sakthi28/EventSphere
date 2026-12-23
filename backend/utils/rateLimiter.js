/**
 * Minimal in-memory rate limiter (no external dependency).
 * Suitable for a single-process internship project; use Redis-backed
 * limiting for multi-instance production deployments.
 */
function createRateLimiter({ windowMs, max, message }) {
  const hits = new Map();

  // Periodically drop expired entries so the map cannot grow forever.
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, windowMs);
  if (cleanup.unref) cleanup.unref();

  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ success: false, message });
    }
    return next();
  };
}

module.exports = createRateLimiter;
