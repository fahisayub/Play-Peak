import express, { Router } from 'express';
import { REQUEST_BODY_LIMIT_BYTES, signUpBody } from '@playpeak/shared';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import { AppError } from '../../platform/http/app-error';
import { originGuard } from '../../platform/http/origin-guard';
import { validate } from '../../platform/http/validate';
import { perMinute, rateLimiter } from '../../platform/rate-limit/rate-limit';

export interface AuthRoutesOptions {
  identity: IdentityProvider;
  webOrigin: string;
  internalKey: string;
  /** Tries per visitor per minute for sign-in and sign-up (5 in production). */
  attemptsPerMinute: number;
}

const SENSITIVE_POSTS = ['/sign-in/email', '/change-password'];
const OTHER_POSTS = ['/sign-out', '/update-user'];
const GETS = ['/get-session'];

/**
 * The sign-in library's routes, mounted at `/api/auth` before the JSON parser. Only the paths in
 * docs/API.md §2 are open: the library offers more (admin tools, social sign-in) that we do not use.
 */
export function authRoutes({
  identity,
  webOrigin,
  internalKey,
  attemptsPerMinute,
}: AuthRoutesOptions): Router {
  const router = Router();
  const attempts = rateLimiter({ ...perMinute(attemptsPerMinute), internalKey });

  router.use(originGuard([webOrigin]));

  // Our own check first: the library refuses a `role` field, and we want it ignored (AUTH-1).
  router.post(
    '/sign-up/email',
    attempts,
    express.json({ limit: REQUEST_BODY_LIMIT_BYTES }),
    validate({ body: signUpBody }),
    identity.httpHandler,
  );
  router.post(SENSITIVE_POSTS, attempts, identity.httpHandler);
  router.post(OTHER_POSTS, identity.httpHandler);
  router.get(GETS, identity.httpHandler);

  router.use((_req, _res, next) => next(new AppError('NOT_FOUND', "We couldn't find that.")));
  return router;
}
