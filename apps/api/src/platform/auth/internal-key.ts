import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { AppError } from '../http/app-error';

/** True when two secrets are the same, compared in constant time. */
function sameSecret(sent: string | undefined, expected: string): boolean {
  if (!sent) return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** For calls from our own scheduled jobs, which carry the shop's internal key instead of a session. */
export function requireInternalKey(expected: string): RequestHandler {
  return (req, _res, next) =>
    next(
      sameSecret(req.header('x-internal-key'), expected)
        ? undefined
        : new AppError('UNAUTHENTICATED', 'Please log in.'),
    );
}
