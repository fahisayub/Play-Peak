import type { GiftOption } from '@playpeak/shared';
import { apiRequest } from '@/lib/api/browser-request';
import type { PaymentChoice, PaymentStatusData, PlacedData } from './checkout-types';

export interface PlaceOrderInput {
  addressId: string;
  /** The total the shopper was shown, wrap included. If the shop's total is different the order is refused (BUN-12). */
  expectedTotalMinor: number;
  idempotencyKey: string;
  payment: PaymentChoice;
  /** The wrap and message, only when the shopper ticked the box. The wrap's price is added by the shop (GIFT-4). */
  gift?: GiftOption;
}

export const placeOrder = (input: PlaceOrderInput) =>
  apiRequest<PlacedData>('POST', '/api/v1/orders', input);

export const readPaymentStatus = (paymentId: string) =>
  apiRequest<PaymentStatusData>('GET', `/api/v1/payments/${paymentId}`);

/** The browser only reports what the payment window handed it; the shop asks the provider before believing it. */
export const confirmPayment = (paymentId: string, proof: Record<string, string>) =>
  apiRequest<PaymentStatusData>('POST', `/api/v1/payments/${paymentId}/confirm`, { proof });
