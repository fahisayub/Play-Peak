import type { ClosestProductsQuery, ProductsQuery } from '@playpeak/shared';
import type { RequestHandler } from 'express';
import { pageMeta, sendData } from '../../platform/http/responses';
import type { ProductService } from './product.service';

export interface ProductController {
  list: RequestHandler;
  closest: RequestHandler;
  get: RequestHandler;
}

/** Turns HTTP into service calls and back. Input has already been checked by the shared schemas. */
export function createProductController(service: ProductService): ProductController {
  return {
    async list(req, res, next) {
      try {
        const result = await service.list(req.query as unknown as ProductsQuery);
        sendData(res, result.items, { meta: pageMeta(result.total, result.page, result.pageSize) });
      } catch (error) {
        next(error);
      }
    },
    async closest(req, res, next) {
      try {
        sendData(res, await service.closest(req.query as unknown as ClosestProductsQuery));
      } catch (error) {
        next(error);
      }
    },
    async get(req, res, next) {
      try {
        sendData(res, await service.get(String(req.params.slug)));
      } catch (error) {
        next(error);
      }
    },
  };
}
