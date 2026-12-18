import type { PaymentStatus } from '@playpeak/shared';
import type { RequestHandler } from 'express';
import { sendData, type CursorMeta } from '../../platform/http/responses';
import type { PaymentAdminService } from './payment.admin.service';

export interface PaymentAdminController {
  list: RequestHandler;
  get: RequestHandler;
  check: RequestHandler;
  retryRefund: RequestHandler;
}

const staffId = (req: Parameters<RequestHandler>[0]) => String(req.user?.id);

export function createPaymentAdminController(service: PaymentAdminService): PaymentAdminController {
  return {
    async list(req, res) {
      const { items, nextCursor, refundsDue } = await service.list(
        req.query as unknown as {
          status?: PaymentStatus;
          q?: string;
          cursor?: string;
          limit: number;
        },
      );
      const meta: CursorMeta & { refundsDue: number } = { nextCursor, refundsDue };
      sendData(res, items, { meta });
    },
    get: async (req, res) => sendData(res, await service.get(String(req.params.id))),
    check: async (req, res) =>
      sendData(res, await service.checkNow(String(req.params.id), staffId(req))),
    retryRefund: async (req, res) =>
      sendData(res, await service.retryRefund(String(req.params.id), staffId(req))),
  };
}
