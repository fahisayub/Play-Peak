import type { PaymentRequest, StartedPayment } from '../../platform/payments/payment.port';
import type { PaymentRecord } from '../payments';

/** Who is paying. The email comes from their session; the name and phone from the address they chose. */
export interface Payer {
  id: string;
  email: string;
}

/** What a provider is told about a payment, all of it from our own record. */
export function paymentRequest(
  payment: PaymentRecord,
  email: string,
): Omit<PaymentRequest, 'simulate'> {
  const units = payment.items.reduce((sum, line) => sum + line.quantity, 0);
  return {
    paymentId: payment.id,
    amountMinor: payment.amountMinor,
    currency: payment.currency,
    customer: { name: payment.address.name, phone: payment.address.phone, email },
    description: units === 1 ? '1 game' : `${units} games`,
  };
}

/** The payment as a provider knows it, or null when it never got as far as the provider. */
export function startedPayment(payment: PaymentRecord, email = ''): StartedPayment | null {
  if (!payment.providerRef) return null;
  return { ...paymentRequest(payment, email), providerRef: payment.providerRef };
}
