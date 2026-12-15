import type { RequestHandler } from 'express';
import { sendData } from '../../platform/http/responses';
import type { CategoryService } from './category.service';

export interface CategoryController {
  list: RequestHandler;
}

export function createCategoryController(service: CategoryService): CategoryController {
  return {
    async list(_req, res, next) {
      try {
        sendData(res, await service.list());
      } catch (error) {
        next(error);
      }
    },
  };
}
