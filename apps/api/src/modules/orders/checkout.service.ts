import type { CreateOrderBody } from '@playpeak/shared';
import type { CheckoutDeps } from './checkout.deps';
import {
  availableProviders,
  handleWebhook,
  paymentStatus,
  type PaymentStatusView,
} from './payment-events';
import { retryRefunds } from './refunds';
import type { OrderView } from './order.presenter';
import { placeOrder, type PlaceResult } from './place-order';
import type { Payer } from './started-payment';
import type { IncomingHttpHeaders } from 'node:http';

/** What `POST /orders` answers: the order is shown as the shopper sees it. */
export type PlacedAnswer =
  | { status: 'completed'; order: OrderView; created: boolean }
  | Exclude<PlaceResult, { status: 'completed' }>;

export interface CheckoutService {
  providers(): { id: string; label: string }[];
  place(payer: Payer, body: CreateOrderBody): Promise<PlacedAnswer>;
  paymentStatus(userId: string, paymentId: string): Promise<PaymentStatusView>;
  webhook(providerId: string, rawBody: Buffer, headers: IncomingHttpHeaders): Promise<void>;
  retryRefunds(limit: number): Promise<{ tried: number; refunded: number }>;
}

/** Checkout is a few functions that share one set of dependencies; this binds them together. */
export function createCheckoutService(deps: CheckoutDeps): CheckoutService {
  return {
    providers: () => availableProviders(deps),
    async place(payer, body) {
      const result = await placeOrder(deps, payer, body);
      if (result.status !== 'completed') return result;
      return { ...result, order: await deps.presentOrder(result.order) };
    },
    paymentStatus: (userId, paymentId) => paymentStatus(deps, userId, paymentId),
    webhook: (providerId, rawBody, headers) =>
      handleWebhook(deps, providerId, { rawBody, headers }),
    retryRefunds: (limit) => retryRefunds(deps, limit),
  };
}
