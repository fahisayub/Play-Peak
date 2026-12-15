import { Router } from 'express';
import type { CategoryController } from './category.controller';

export function categoryRoutes(controller: CategoryController): Router {
  const router = Router();
  router.get('/categories', controller.list);
  return router;
}
