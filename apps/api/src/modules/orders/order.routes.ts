import { idParams, ordersQuery } from '@playpeak/shared';
import { Router } from 'express';
import { requireSession } from '../../platform/auth/auth-middleware';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import { validate } from '../../platform/http/validate';
import { perMinute, rateLimiter } from '../../platform/rate-limit/rate-limit';
import type { OrderController } from './order.controller';

const SIGNED_IN_PER_MINUTE = 120;

/** Order history, detail and cancel: the signed-in person's own orders only (docs/API.md §6). */
export function orderRoutes(
  controller: OrderController,
  identity: IdentityProvider,
  internalKey: string,
): Router {
  const router = Router();
  const signedIn = [
    requireSession(identity),
    rateLimiter({ ...perMinute(SIGNED_IN_PER_MINUTE), internalKey, userId: (req) => req.user?.id }),
  ];
  router.get('/orders', ...signedIn, validate({ query: ordersQuery }), controller.list);
  router.get('/orders/:id', ...signedIn, validate({ params: idParams }), controller.get);
  router.post('/orders/:id/cancel', ...signedIn, validate({ params: idParams }), controller.cancel);
  return router;
}
