import type { RequestHandler } from 'express';
import { sendData } from '../../platform/http/responses';
import type { CustomerService } from './customer.service';

export interface CustomerController {
  list: RequestHandler;
  setDisabled: RequestHandler;
}

export function createCustomerController(service: CustomerService): CustomerController {
  return {
    async list(req, res) {
      const { items, nextCursor } = await service.list(
        req.query as unknown as Parameters<CustomerService['list']>[0],
      );
      sendData(res, items, { meta: { nextCursor } });
    },
    setDisabled: async (req, res) =>
      sendData(
        res,
        await service.setDisabled(req.user!.id, String(req.params.id), req.body.disabled),
      ),
  };
}
