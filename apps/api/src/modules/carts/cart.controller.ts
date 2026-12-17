import type { RequestHandler } from 'express';
import { sendData } from '../../platform/http/responses';
import type { CartService } from './cart.service';

export interface CartController {
  get: RequestHandler;
  count: RequestHandler;
  setItem: RequestHandler;
  removeItem: RequestHandler;
  clear: RequestHandler;
  suggestions: RequestHandler;
}

/** The signed-in person's id comes from the session that `requireSession` attached, never from the request. */
export function createCartController(service: CartService): CartController {
  const user = (req: Parameters<RequestHandler>[0]) => String(req.user?.id);
  return {
    async get(req, res, next) {
      try {
        sendData(res, await service.get(user(req)));
      } catch (error) {
        next(error);
      }
    },
    async count(req, res, next) {
      try {
        sendData(res, { count: await service.count(user(req)) });
      } catch (error) {
        next(error);
      }
    },
    async setItem(req, res, next) {
      try {
        const { quantity } = req.body as { quantity: number };
        sendData(res, await service.setItem(user(req), String(req.params.productId), quantity));
      } catch (error) {
        next(error);
      }
    },
    async removeItem(req, res, next) {
      try {
        sendData(res, await service.removeItem(user(req), String(req.params.productId)));
      } catch (error) {
        next(error);
      }
    },
    async clear(req, res, next) {
      try {
        sendData(res, await service.clear(user(req)));
      } catch (error) {
        next(error);
      }
    },
    async suggestions(req, res, next) {
      try {
        sendData(res, await service.suggestions(user(req)));
      } catch (error) {
        next(error);
      }
    },
  };
}
