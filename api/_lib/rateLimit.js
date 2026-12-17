const GLOBAL_RATE_LIMITER_KEY = Symbol.for('testing.loginRateLimiter.v1');

/**
 * Sliding-window in-memory rate limiter for failed authentication attempts.
 * Note: On serverless platforms, memory is per-instance; back with a shared
 * store (e.g. Redis) if strict cross-instance rate limiting is required.
 */
export class LoginRateLimiter {
  constructor({ maxAttempts = 10, windowMs = 15 * 60 * 1000 } = {}) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
    this._attempts = new Map();
  }

  _prune(key, nowMs) {
    const timestamps = this._attempts.get(key);
    if (!timestamps) return [];
    const cutoff = nowMs - this.windowMs;
    const recent = timestamps.filter((ts) => ts > cutoff);
    if (recent.length === 0) {
      this._attempts.delete(key);
    } else {
      this._attempts.set(key, recent);
    }
    return recent;
  }

  check(key, nowMs = Date.now()) {
    const recent = this._prune(key, nowMs);
    if (recent.length >= this.maxAttempts) {
      const oldest = recent[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      return { allowed: false, retryAfterSeconds };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }

  recordFailure(key, nowMs = Date.now()) {
    const recent = this._prune(key, nowMs);
    recent.push(nowMs);
    this._attempts.set(key, recent);
  }

  reset(key) {
    this._attempts.delete(key);
  }
}

export function getLoginRateLimiter() {
  if (!globalThis[GLOBAL_RATE_LIMITER_KEY]) {
    globalThis[GLOBAL_RATE_LIMITER_KEY] = new LoginRateLimiter();
  }
  return globalThis[GLOBAL_RATE_LIMITER_KEY];
}

export function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}
