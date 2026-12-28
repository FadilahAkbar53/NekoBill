import { Request, Response, NextFunction } from 'express';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface CreateRateLimiterOptions {
  keyPrefix: string;
  windowMs: number;
  maxAttempts: number;
  message: string;
}

function getClientIp(req: Request): string {
  // Rely on Express req.ip (respects app.set('trust proxy', 1)) instead of spoofable raw X-Forwarded-For
  const rawIp = req.ip || req.socket?.remoteAddress || 'unknown';
  return rawIp.replace(/^::ffff:/, '').slice(0, 128) || 'unknown';
}

export function createRateLimiter(options: CreateRateLimiterOptions) {
  const store = new Map<string, RateLimitEntry>();

  // Periodically sweep expired buckets to prevent unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(k);
      }
    }
  }, Math.min(options.windowMs, 5 * 60 * 1000));
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const ip = getClientIp(req);
    const key = `${options.keyPrefix}:${ip}`;
    const existing = store.get(key);

    if (!existing || existing.resetAt <= now) {
      const resetAt = now + options.windowMs;
      store.set(key, { count: 1, resetAt });
      res.setHeader('X-RateLimit-Limit', String(options.maxAttempts));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxAttempts - 1)));
      res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)));
      return next();
    }

    existing.count += 1;
    const remaining = Math.max(0, options.maxAttempts - existing.count);
    res.setHeader('X-RateLimit-Limit', String(options.maxAttempts));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(existing.resetAt / 1000)));

    if (existing.count > options.maxAttempts) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      const retryMinutes = Math.max(1, Math.ceil(retryAfterSec / 60));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message: `${options.message} (coba lagi dalam ±${retryMinutes} menit)`
      });
    }

    return next();
  };
}

/** Max 10 attempts per IP per 15 minutes on authentication endpoints */
export const loginRateLimiter = createRateLimiter({
  keyPrefix: 'login',
  windowMs: 15 * 60 * 1000,
  maxAttempts: 10,
  message: 'Terlalu banyak percobaan login gagal dari IP Anda'
});

/** Max 5 tenant registrations per IP per 15 minutes */
export const registerRateLimiter = createRateLimiter({
  keyPrefix: 'register',
  windowMs: 15 * 60 * 1000,
  maxAttempts: 5,
  message: 'Terlalu banyak percobaan pendaftaran ISP dari IP Anda'
});

/** Max 40 uploads per IP per 15 minutes */
export const uploadRateLimiter = createRateLimiter({
  keyPrefix: 'upload',
  windowMs: 15 * 60 * 1000,
  maxAttempts: 40,
  message: 'Terlalu banyak permintaan unggah berkas dari IP Anda'
});
