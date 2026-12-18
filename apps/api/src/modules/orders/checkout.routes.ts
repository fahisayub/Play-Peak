import express, { Router } from 'express';
import {
  confirmPaymentBody,
  createOrderBody,
  idParams,
  providerParams,
  REQUEST_BODY_LIMIT_BYTES,
} from '@playpeak/shared';
import { requireSession } from '../../platform/auth/auth-middleware';
import { requireInternalKey } from '../../platform/auth/internal-key';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import { validate } from '../../platform/http/validate';
import { perMinute, rateLimiter } from '../../platform/rate-limit/rate-limit';
import type { CheckoutController } from './checkout.controller';

const SIGNED_IN_PER_MINUTE = 120;
const ORDERS_PER_MINUTE = 10;

/** Placing an order is limited more tightly than the rest (docs/API.md §1). */
export function checkoutRoutes(
  controller: CheckoutController,
  identity: IdentityProvider,
  internalKey: string,
): Router {
  const router = Router();
  const user = (req: express.Request) => req.user?.id;
  const signedIn = [
    requireSession(identity),
    rateLimiter({ ...perMinute(SIGNED_IN_PER_MINUTE), internalKey, userId: user }),
  ];
  router.get('/payment-providers', ...signedIn, controller.providers);
  router.post(
    '/orders',
    requireSession(identity),
    rateLimiter({ ...perMinute(ORDERS_PER_MINUTE), internalKey, userId: user }),
    validate({ body: createOrderBody }),
    controller.place,
  );
  router.get('/payments/open', ...signedIn, controller.openPayment);
  router.post(
    '/payments/:id/confirm',
    ...signedIn,
    validate({ params: idParams, body: confirmPaymentBody }),
    controller.confirm,
  );
  router.get(
    '/payments/:id',
    ...signedIn,
    validate({ params: idParams }),
    controller.paymentStatus,
  );
  return router;
}

/**
 * Provider webhooks read the raw body, because the signature covers the exact bytes. Mounted before the JSON
 * parser and outside the browser origin check; the signature is the proof (docs/API.md §1). Our own scheduled
 * sweep is here too, for the same reason: it is no browser, and the internal key is its proof.
 */
export function paymentWebhookRoutes(controller: CheckoutController, internalKey: string): Router {
  const router = Router();
  router.post('/api/v1/internal/payments/sweep', requireInternalKey(internalKey), controller.sweep);
  router.post(
    '/api/v1/payments/webhooks/:provider',
    express.raw({ type: () => true, limit: REQUEST_BODY_LIMIT_BYTES }),
    validate({ params: providerParams }),
    controller.webhook,
  );
  return router;
}
