import { categoryBody, idParams } from '@playpeak/shared';
import { Router } from 'express';
import { validate } from '../../platform/http/validate';
import type { CategoryAdminController } from './category.admin.controller';

/** Relative to `/admin`; the admin router has already checked the role (API.md §9). */
export function categoryAdminRoutes(controller: CategoryAdminController): Router {
  const router = Router();
  router.get('/categories', controller.list);
  router.post('/categories', validate({ body: categoryBody }), controller.create);
  router.patch(
    '/categories/:id',
    validate({ params: idParams, body: categoryBody }),
    controller.update,
  );
  router.delete('/categories/:id', validate({ params: idParams }), controller.remove);
  return router;
}
