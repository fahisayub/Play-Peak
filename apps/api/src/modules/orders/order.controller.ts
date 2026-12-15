import type { OrdersQuery } from '@playpeak/shared';
import type { RequestHandler } from 'express';
import { pageMeta, sendData } from '../../platform/http/responses';
import type { OrderService } from './order.service';

export interface OrderController {
  list: RequestHandler;
  get: RequestHandler;
  cancel: RequestHandler;
}

export function createOrderController(service: OrderService): OrderController {
  const user = (req: Parameters<RequestHandler>[0]) => String(req.user?.id);
  return {
    async list(req, res, next) {
      try {
        const { page, pageSize } = req.query as unknown as OrdersQuery;
        const result = await service.list(user(req), { page, pageSize });
        sendData(res, result.items, { meta: pageMeta(result.total, page, pageSize) });
      } catch (error) {
        next(error);
      }
    },
    async get(req, res, next) {
      try {
        sendData(res, await service.get(user(req), String(req.params.id)));
      } catch (error) {
        next(error);
      }
    },
    async cancel(req, res, next) {
      try {
        sendData(res, await service.cancel(user(req), String(req.params.id)));
      } catch (error) {
        next(error);
      }
    },
  };
}
