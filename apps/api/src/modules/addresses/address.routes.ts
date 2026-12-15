import { createAddressBody, idParams, updateAddressBody } from '@playpeak/shared';
import { Router } from 'express';
import { requireSession } from '../../platform/auth/auth-middleware';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import { validate } from '../../platform/http/validate';
import { perMinute, rateLimiter } from '../../platform/rate-limit/rate-limit';
import type { AddressController } from './address.controller';

const SIGNED_IN_PER_MINUTE = 120;

export function addressRoutes(
  controller: AddressController,
  identity: IdentityProvider,
  internalKey: string,
): Router {
  const router = Router();
  router.use('/addresses', requireSession(identity));
  router.use(
    '/addresses',
    rateLimiter({ ...perMinute(SIGNED_IN_PER_MINUTE), internalKey, userId: (req) => req.user?.id }),
  );
  router.get('/addresses', controller.list);
  router.post('/addresses', validate({ body: createAddressBody }), controller.create);
  router.patch(
    '/addresses/:id',
    validate({ params: idParams, body: updateAddressBody }),
    controller.update,
  );
  router.delete('/addresses/:id', validate({ params: idParams }), controller.remove);
  return router;
}
