import {
  adminProductsQuery,
  createProductBody,
  idParams,
  updateProductBody,
  uploadUrlBody,
} from '@playpeak/shared';
import { Router } from 'express';
import { validate } from '../../platform/http/validate';
import type { ProductAdminController } from './product.admin.controller';
import { requirePermission } from '../../platform/auth/auth-middleware';

/** Relative to `/admin`; the admin router has already checked the role (docs/API.md §9). */
export function productAdminRoutes(controller: ProductAdminController): Router {
  const router = Router();
  router.get(
    '/products',
    requirePermission('catalogue:manage'),
    validate({ query: adminProductsQuery }),
    controller.list,
  );
  router.post(
    '/products',
    requirePermission('catalogue:manage'),
    validate({ body: createProductBody }),
    controller.create,
  );
  router.get(
    '/products/:id',
    requirePermission('catalogue:manage'),
    validate({ params: idParams }),
    controller.get,
  );
  router.patch(
    '/products/:id',
    requirePermission('catalogue:manage'),
    validate({ params: idParams, body: updateProductBody }),
    controller.update,
  );
  router.delete(
    '/products/:id',
    requirePermission('catalogue:manage'),
    validate({ params: idParams }),
    controller.remove,
  );
  router.post(
    '/products/:id/restore',
    requirePermission('catalogue:manage'),
    validate({ params: idParams }),
    controller.restore,
  );
  router.post(
    '/uploads',
    requirePermission('catalogue:manage'),
    validate({ body: uploadUrlBody }),
    controller.uploadUrl,
  );
  return router;
}
