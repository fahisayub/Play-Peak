import type { CreateOrderBody } from '@playpeak/shared';
import type { RequestHandler } from 'express';
import { sendData } from '../../platform/http/responses';
import type { CheckoutService } from './checkout.service';

export interface CheckoutController {
  providers: RequestHandler;
  place: RequestHandler;
  paymentStatus: RequestHandler;
  webhook: RequestHandler;
}

export function createCheckoutController(service: CheckoutService): CheckoutController {
  const user = (req: Parameters<RequestHandler>[0]) => String(req.user?.id);
  return {
    providers(_req, res) {
      sendData(res, service.providers());
    },
    async place(req, res, next) {
      try {
        const payer = { id: user(req), email: req.user?.email ?? '' };
        const result = await service.place(payer, req.body as CreateOrderBody);
        if (result.status === 'completed') {
          const { status, order } = result;
          return sendData(res, { status, order }, { status: result.created ? 201 : 200 });
        }
        sendData(res, result, { status: 202 });
      } catch (error) {
        next(error);
      }
    },
    async paymentStatus(req, res, next) {
      try {
        sendData(res, await service.paymentStatus(user(req), String(req.params.id)));
      } catch (error) {
        next(error);
      }
    },
    async webhook(req, res, next) {
      try {
        await service.webhook(String(req.params.provider), req.body as Buffer, req.headers);
        sendData(res, { received: true });
      } catch (error) {
        next(error);
      }
    },
  };
}
