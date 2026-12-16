import { adminOrdersQuery, idParams, orderStatusBody } from '@playpeak/shared';
import { Router } from 'express';
import { validate } from '../../platform/http/validate';
import type { OrderAdminController } from './order.admin.controller';
import { requirePermission } from '../../platform/auth/auth-middleware';

/** Relative to `/admin`; the admin router has already checked the role (API.md §9). */
export function orderAdminRoutes(controller: OrderAdminController): Router {
  const router = Router();
  router.get(
    '/orders',
    requirePermission('orders:manage'),
    validate({ query: adminOrdersQuery }),
    controller.list,
  );
  router.get(
    '/orders/:id',
    requirePermission('orders:manage'),
    validate({ params: idParams }),
    controller.get,
  );
  router.patch(
    '/orders/:id/status',
    requirePermission('orders:manage'),
    validate({ params: idParams, body: orderStatusBody }),
    controller.moveTo,
  );
  return router;
}
