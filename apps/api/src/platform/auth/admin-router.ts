import { Router } from 'express';
import { perMinute, rateLimiter } from '../rate-limit/rate-limit';
import { requireStaff } from './auth-middleware';
import type { IdentityProvider } from './identity.port';

const ADMIN_PER_MINUTE = 300;

/**
 * The router every `/admin` route hangs off. The staff check runs first and covers everything added to it, and each
 * route then names its own permission with `requirePermission` (docs/API.md §9). A visitor gets 401, a shopper 403.
 */
export function createAdminRouter(identity: IdentityProvider, internalKey: string): Router {
  const router = Router();
  router.use(requireStaff(identity));
  router.use(
    rateLimiter({ ...perMinute(ADMIN_PER_MINUTE), internalKey, userId: (req) => req.user?.id }),
  );
  return router;
}
