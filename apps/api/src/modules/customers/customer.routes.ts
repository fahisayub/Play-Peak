import { adminCustomersQuery, customerBody } from '@playpeak/shared';
import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../platform/http/validate';
import type { CustomerController } from './customer.controller';

/** Identity ids belong to the sign-in library, so only their length is checked here. */
const customerParams = z.object({ id: z.string().min(1).max(64) });

/** Relative to `/admin`; the admin router has already checked the role (API.md §9). */
export function customerAdminRoutes(controller: CustomerController): Router {
  const router = Router();
  router.get('/customers', validate({ query: adminCustomersQuery }), controller.list);
  router.patch(
    '/customers/:id',
    validate({ params: customerParams, body: customerBody }),
    controller.setDisabled,
  );
  return router;
}
