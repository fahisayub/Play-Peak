import { timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { rateLimit as expressRateLimit, ipKeyGenerator } from 'express-rate-limit';
import { AppError } from '../http/app-error';

export interface RateLimitOptions {
  windowMs: number;
  limit: number;
  /** Counts per signed-in user when this returns an id, otherwise per visitor address. */
  userId?: (req: Request) => string | undefined;
  /** The web server's own reads send this key and are not counted as one visitor. */
  internalKey?: string;
}

const ONE_MINUTE = 60_000;
export const perMinute = (limit: number): Pick<RateLimitOptions, 'windowMs' | 'limit'> => ({
  windowMs: ONE_MINUTE,
  limit,
});

function sameSecret(sent: string | undefined, expected: string | undefined): boolean {
  if (!sent || !expected) return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Limits are held in memory: fine for one server, to be moved to a shared store before a second (docs/DATA-MODEL.md §1). */
export function rateLimiter(options: RateLimitOptions): RequestHandler {
  return expressRateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => sameSecret(req.header('x-internal-key'), options.internalKey),
    keyGenerator: (req) => {
      const user = options.userId?.(req);
      return user ? `user:${user}` : `ip:${ipKeyGenerator(req.ip ?? 'unknown')}`;
    },
    handler: (_req, _res, next) =>
      next(new AppError('RATE_LIMITED', 'Too many tries. Please wait a moment and try again.')),
  });
}
