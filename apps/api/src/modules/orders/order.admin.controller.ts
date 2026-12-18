import type { OrderStatus } from '@playpeak/shared';
import type { RequestHandler } from 'express';
import { sendData } from '../../platform/http/responses';
import type { OrderAdminService } from './order.admin.service';

export interface OrderAdminController {
  list: RequestHandler;
  get: RequestHandler;
  moveTo: RequestHandler;
  cancelAndRefund: RequestHandler;
}

export function createOrderAdminController(service: OrderAdminService): OrderAdminController {
  return {
    async list(req, res) {
      const { items, nextCursor } = await service.list(
        req.query as unknown as Parameters<OrderAdminService['list']>[0],
      );
      sendData(res, items, { meta: { nextCursor } });
    },
    get: async (req, res) => sendData(res, await service.get(String(req.params.id))),
    moveTo: async (req, res) =>
      sendData(res, await service.moveTo(String(req.params.id), req.body.status as OrderStatus)),
    cancelAndRefund: async (req, res) =>
      sendData(
        res,
        await service.cancelAndRefund(String(req.params.id), {
          staffId: String(req.user?.id),
          reason: String(req.body.reason),
        }),
      ),
  };
}
