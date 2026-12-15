import { apiRequest } from '@/lib/api/browser-request';
import type { PaymentChoice, PaymentStatusData, PlacedData } from './checkout-types';

export interface PlaceOrderInput {
  addressId: string;
  idempotencyKey: string;
  payment: PaymentChoice;
}

export const placeOrder = (input: PlaceOrderInput) =>
  apiRequest<PlacedData>('POST', '/api/v1/orders', input);

export const readPaymentStatus = (paymentId: string) =>
  apiRequest<PaymentStatusData>('GET', `/api/v1/payments/${paymentId}`);
