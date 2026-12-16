import { adminOrdersQuery, idParams, orderStatusBody } from '@playpeak/shared';
import { Router } from 'express';
import { validate } from '../../platform/http/validate';
import type { OrderAdminController } from './order.admin.controller';

/** Relative to `/admin`; the admin router has already checked the role (API.md §9). */
export function orderAdminRoutes(controller: OrderAdminController): Router {
  const router = Router();
  router.get('/orders', validate({ query: adminOrdersQuery }), controller.list);
  router.get('/orders/:id', validate({ params: idParams }), controller.get);
  router.patch(
    '/orders/:id/status',
    validate({ params: idParams, body: orderStatusBody }),
    controller.moveTo,
  );
  return router;
}
