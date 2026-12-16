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

/** Relative to `/admin`; the admin router has already checked the role (API.md §9). */
export function productAdminRoutes(controller: ProductAdminController): Router {
  const router = Router();
  router.get('/products', validate({ query: adminProductsQuery }), controller.list);
  router.post('/products', validate({ body: createProductBody }), controller.create);
  router.get('/products/:id', validate({ params: idParams }), controller.get);
  router.patch(
    '/products/:id',
    validate({ params: idParams, body: updateProductBody }),
    controller.update,
  );
  router.delete('/products/:id', validate({ params: idParams }), controller.remove);
  router.post('/products/:id/restore', validate({ params: idParams }), controller.restore);
  router.post('/uploads', validate({ body: uploadUrlBody }), controller.uploadUrl);
  return router;
}
