// ============================================================
// PDFWorld Rate Limiter Middleware
// ============================================================

import { Request, Response, NextFunction } from 'express';

export interface RateLimitConfig {
  windowMs: number;
  max: number;
  message?: string;
  statusCode?: number;
  skipSuccessfulRequests?: boolean;
  keyGenerator?: (req: Request) => string;
}

export interface RateLimitResult {
  totalHits: number;
  resetTime: Date;
}

const store = new Map<string, { count: number; resetTime: Date }>();

function cleanupStore(): void {
  const now = new Date();
  for (const [key, value] of store.entries()) {
    if (now > value.resetTime) {
      store.delete(key);
    }
  }
}

setInterval(cleanupStore, 60000);

export function rateLimiter(config: RateLimitConfig) {
  const {
    windowMs = 60000,
    max = 100,
    message = 'Too many requests, please try again later.',
    statusCode = 429,
    skipSuccessfulRequests = false,
    keyGenerator = (req: Request) => req.ip || req.socket.remoteAddress || 'unknown'
  } = config;

  return (req: Request, res: Response, next: NextFunction) => {
    const key = keyGenerator(req);
    const now = new Date();
    const resetTime = new Date(now.getTime() + windowMs);

    let record = store.get(key);
    if (!record || now > record.resetTime) {
      record = { count: 0, resetTime };
      store.set(key, record);
    }

    record.count++;

    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - record.count));
    res.setHeader('X-RateLimit-Reset', Math.ceil(record.resetTime.getTime() / 1000));

    if (record.count > max) {
      return res.status(statusCode).json({
        error: message,
        retryAfter: Math.ceil((record.resetTime.getTime() - now.getTime()) / 1000)
      });
    }

    if (skipSuccessfulRequests) {
      const originalEnd = res.end;
      res.end = function (this: Response, ...args: any[]) {
        if (res.statusCode < 400) {
          record!.count = Math.max(0, record!.count - 1);
        }
        return originalEnd.apply(this, args);
      } as any;
    }

    next();
  };
}

export function createGlobalRateLimiter() {
  return rateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    message: 'Global rate limit exceeded. Please try again later.'
  });
}

export function createApiRateLimiter() {
  return rateLimiter({
    windowMs: 60 * 1000,
    max: 100,
    message: 'API rate limit exceeded. Please slow down.'
  });
}

export function createUploadRateLimiter() {
  return rateLimiter({
    windowMs: 60 * 1000,
    max: 10,
    message: 'Upload rate limit exceeded. Please wait before uploading again.'
  });
}

export function createConversionRateLimiter() {
  return rateLimiter({
    windowMs: 60 * 1000,
    max: 5,
    message: 'Conversion rate limit exceeded. Please wait before converting again.'
  });
}

export default rateLimiter;
