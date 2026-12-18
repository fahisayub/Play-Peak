import type { Charge, PaymentMethod } from '../../payment.port';

/** The parts of a Razorpay payment we read. Razorpay sends much more; none of it is kept. */
export interface RazorpayPayment {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  method: string;
  created_at?: number;
}

const METHODS: Record<string, PaymentMethod> = {
  card: 'card',
  upi: 'upi',
  netbanking: 'netbanking',
  wallet: 'wallet',
  emi: 'emi',
};

/** Razorpay's payment method in our words. Anything we have no word for is "other". */
export const methodOf = (method: string): PaymentMethod => METHODS[method] ?? 'other';

export function chargeOf(payment: RazorpayPayment): Charge {
  return {
    providerPaymentRef: payment.id,
    method: methodOf(payment.method),
    amountMinor: payment.amount,
    currency: payment.currency,
  };
}
