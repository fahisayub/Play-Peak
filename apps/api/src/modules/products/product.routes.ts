import { closestProductsQuery, productSlugParams, productsQuery } from '@playpeak/shared';
import { Router } from 'express';
import { validate } from '../../platform/http/validate';
import type { ProductController } from './product.controller';

/** Public catalogue routes. `/products/closest` is declared before `/products/:slug` so it is not read as a slug. */
export function productRoutes(controller: ProductController): Router {
  const router = Router();
  router.get('/products', validate({ query: productsQuery }), controller.list);
  router.get('/products/closest', validate({ query: closestProductsQuery }), controller.closest);
  router.get('/products/:slug', validate({ params: productSlugParams }), controller.get);
  return router;
}
