import { Router } from 'express';
import { perMinute, rateLimiter } from '../rate-limit/rate-limit';
import { requireRole } from './auth-middleware';
import type { IdentityProvider } from './identity.port';

const ADMIN_PER_MINUTE = 300;

/**
 * The router every `/admin` route hangs off. The role check runs first and covers everything added to it, so a
 * route cannot be mounted without it (API.md §9). A visitor gets 401 and a shopper gets 403.
 */
export function createAdminRouter(identity: IdentityProvider, internalKey: string): Router {
  const router = Router();
  router.use(requireRole(identity, 'admin'));
  router.use(
    rateLimiter({ ...perMinute(ADMIN_PER_MINUTE), internalKey, userId: (req) => req.user?.id }),
  );
  return router;
}
