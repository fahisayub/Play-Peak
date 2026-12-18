import type { ConfirmPaymentBody, CreateOrderBody } from '@playpeak/shared';
import type { IncomingHttpHeaders } from 'node:http';
import type { CheckoutDeps } from './checkout.deps';
import { availableProviders, handleWebhook } from './payment-events';
import {
  confirmPayment,
  openPaymentOf,
  paymentStatus,
  type PaymentStatusView,
} from './payment-status';
import type { OrderView } from './order.presenter';
import { checkNow, retryRefund } from './payment-staff-actions';
import { placeOrder, type PlaceResult } from './place-order';
import { retryRefunds } from './refunds';
import { sweepPayments, type SweepResult } from './sweep-payments';
import type { Payer } from './started-payment';

/** What `POST /orders` answers: the order is shown as the shopper sees it. */
export type PlacedAnswer =
  | { status: 'completed'; order: OrderView; created: boolean }
  | Exclude<PlaceResult, { status: 'completed' }>;

export interface CheckoutService {
  providers(): { id: string; label: string; mode: string }[];
  place(payer: Payer, body: CreateOrderBody): Promise<PlacedAnswer>;
  paymentStatus(userId: string, paymentId: string): Promise<PaymentStatusView>;
  /** The shopper's browser says it paid: the provider is asked, and only its answer counts. */
  confirm(
    userId: string,
    paymentId: string,
    proof: ConfirmPaymentBody['proof'],
  ): Promise<PaymentStatusView>;
  /** The payment the shopper started and has not finished, or null. */
  openPayment(userId: string): Promise<{ paymentId: string; createdAt: string } | null>;
  webhook(providerId: string, rawBody: Buffer, headers: IncomingHttpHeaders): Promise<void>;
  /** Staff: ask the provider about a waiting payment now, and act on the answer. */
  checkNow(paymentId: string, staffId: string): Promise<void>;
  /** Staff: send an owed refund again. */
  retryRefund(paymentId: string, staffId: string): Promise<void>;
  /** The scheduled safety net: finishes or closes stuck payments and retries owed refunds. */
  sweep(limit: number): Promise<SweepResult>;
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
    confirm: (userId, paymentId, proof) => confirmPayment(deps, { userId, paymentId }, proof),
    openPayment: (userId) => openPaymentOf(deps, userId),
    webhook: (providerId, rawBody, headers) =>
      handleWebhook(deps, providerId, { rawBody, headers }),
    checkNow: (paymentId, staffId) => checkNow(deps, paymentId, staffId),
    retryRefund: (paymentId, staffId) => retryRefund(deps, paymentId, staffId),
    sweep: (limit) => sweepPayments(deps, limit),
    retryRefunds: (limit) => retryRefunds(deps, limit),
  };
}
