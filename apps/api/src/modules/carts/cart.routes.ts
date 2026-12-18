import { productIdParams, putCartItemBody } from '@playpeak/shared';
import { Router } from 'express';
import { requireSession } from '../../platform/auth/auth-middleware';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import { validate } from '../../platform/http/validate';
import { perMinute, rateLimiter } from '../../platform/rate-limit/rate-limit';
import type { CartController } from './cart.controller';

const SIGNED_IN_PER_MINUTE = 120;

/** Every cart route needs a signed-in person (docs/API.md §4). */
export function cartRoutes(
  controller: CartController,
  identity: IdentityProvider,
  internalKey: string,
): Router {
  const router = Router();
  router.use('/cart', requireSession(identity));
  router.use(
    '/cart',
    rateLimiter({ ...perMinute(SIGNED_IN_PER_MINUTE), internalKey, userId: (req) => req.user?.id }),
  );
  router.get('/cart', controller.get);
  router.get('/cart/count', controller.count);
  router.get('/cart/suggestions', controller.suggestions);
  router.put(
    '/cart/items/:productId',
    validate({ params: productIdParams, body: putCartItemBody }),
    controller.setItem,
  );
  router.delete(
    '/cart/items/:productId',
    validate({ params: productIdParams }),
    controller.removeItem,
  );
  router.delete('/cart', controller.clear);
  return router;
}
