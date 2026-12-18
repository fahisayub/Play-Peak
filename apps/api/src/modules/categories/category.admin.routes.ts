import { categoryBody, idParams } from '@playpeak/shared';
import { Router } from 'express';
import { validate } from '../../platform/http/validate';
import type { CategoryAdminController } from './category.admin.controller';
import { requirePermission } from '../../platform/auth/auth-middleware';

/** Relative to `/admin`; the admin router has already checked the role (docs/API.md §9). */
export function categoryAdminRoutes(controller: CategoryAdminController): Router {
  const router = Router();
  router.get('/categories', requirePermission('catalogue:manage'), controller.list);
  router.post(
    '/categories',
    requirePermission('catalogue:manage'),
    validate({ body: categoryBody }),
    controller.create,
  );
  router.patch(
    '/categories/:id',
    requirePermission('catalogue:manage'),
    validate({ params: idParams, body: categoryBody }),
    controller.update,
  );
  router.delete(
    '/categories/:id',
    requirePermission('catalogue:manage'),
    validate({ params: idParams }),
    controller.remove,
  );
  return router;
}
