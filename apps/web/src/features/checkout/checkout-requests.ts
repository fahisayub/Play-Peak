import { apiRequest } from '@/lib/api/browser-request';
import type { PaymentChoice, PaymentStatusData, PlacedData } from './checkout-types';

export interface PlaceOrderInput {
  addressId: string;
  /** The total the shopper was shown. If the shop's total is different the order is refused (BUN-12). */
  expectedTotalMinor: number;
  idempotencyKey: string;
  payment: PaymentChoice;
}

export const placeOrder = (input: PlaceOrderInput) =>
  apiRequest<PlacedData>('POST', '/api/v1/orders', input);

export const readPaymentStatus = (paymentId: string) =>
  apiRequest<PaymentStatusData>('GET', `/api/v1/payments/${paymentId}`);
