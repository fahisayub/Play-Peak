import { closeAccountBody } from '@playpeak/shared';
import { Router } from 'express';
import { requireSession } from '../../platform/auth/auth-middleware';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import { validate } from '../../platform/http/validate';
import { perMinute, rateLimiter } from '../../platform/rate-limit/rate-limit';
import type { AccountController } from './account.controller';

/** Closing is rare and asks for the password, so a password guesser gets very few tries. */
const CLOSE_PER_MINUTE = 5;

export function accountRoutes(
  controller: AccountController,
  identity: IdentityProvider,
  internalKey: string,
): Router {
  const router = Router();
  router.post(
    '/account/close',
    requireSession(identity),
    rateLimiter({ ...perMinute(CLOSE_PER_MINUTE), internalKey, userId: (req) => req.user?.id }),
    validate({ body: closeAccountBody }),
    controller.close,
  );
  return router;
}
