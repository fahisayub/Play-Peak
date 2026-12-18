import type { RequestHandler } from 'express';
import { AppError } from './app-error';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const WEBHOOK_PREFIX = '/api/v1/payments/webhooks/';

/**
 * Requests that change data must come from our own site and, when they carry a body, be JSON
 * (docs/API.md §1). Provider webhooks are exempt: their signature is the check.
 */
export function originGuard(allowedOrigins: string[]): RequestHandler {
  const allowed = new Set(allowedOrigins);
  return (req, _res, next) => {
    // The router strips its own prefix from req.path, so the full path is rebuilt here.
    const fullPath = req.baseUrl + req.path;
    if (SAFE_METHODS.has(req.method) || fullPath.startsWith(WEBHOOK_PREFIX)) return next();
    const origin = req.header('origin');
    if (!origin || !allowed.has(origin))
      return next(new AppError('FORBIDDEN', "That request isn't allowed."));
    const hasBody =
      Number(req.header('content-length') ?? 0) > 0 || req.header('transfer-encoding');
    if (hasBody && !req.is('application/json')) {
      return next(new AppError('VALIDATION_ERROR', 'Send JSON.'));
    }
    next();
  };
}
