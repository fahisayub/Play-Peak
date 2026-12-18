import { adminPaymentsQuery, idParams } from '@playpeak/shared';
import { Router } from 'express';
import { requirePermission } from '../../platform/auth/auth-middleware';
import { validate } from '../../platform/http/validate';
import type { PaymentAdminController } from './payment.admin.controller';

/** Relative to `/admin`. Managers and admins may look; only admins may move money (spec 007, Q120). */
export function paymentAdminRoutes(controller: PaymentAdminController): Router {
  const router = Router();
  router.get(
    '/payments',
    requirePermission('payments:view'),
    validate({ query: adminPaymentsQuery }),
    controller.list,
  );
  router.get(
    '/payments/:id',
    requirePermission('payments:view'),
    validate({ params: idParams }),
    controller.get,
  );
  router.post(
    '/payments/:id/check',
    requirePermission('payments:view'),
    validate({ params: idParams }),
    controller.check,
  );
  router.post(
    '/payments/:id/refund-retry',
    requirePermission('payments:refund'),
    validate({ params: idParams }),
    controller.retryRefund,
  );
  return router;
}
