import type { TransactionHandle } from '../../platform/database/database.port';
import type { CheckoutDeps } from './checkout.deps';
import type { OrderRefunds } from './order.service';

type RefundDeps = Pick<CheckoutDeps, 'payments' | 'registry' | 'report'>;

/**
 * Asks the provider to return the money for a payment marked as owed, and records that it did. Safe to call
 * any number of times: the payment's id is the key, so the provider pays back once. A failure leaves the
 * payment owed for the sweeper to try again. Returns whether the money is now on its way back.
 */
export async function sendRefund(deps: RefundDeps, paymentId: string): Promise<boolean> {
  const payment = await deps.payments.findById(paymentId);
  if (payment?.status !== 'refund_pending' || !payment.providerRef) return false;
  const provider = deps.registry.get(payment.provider);
  if (!provider) return false;
  try {
    const result = await provider.refund({
      providerRef: payment.providerRef,
      ...(payment.providerPaymentRef ? { providerPaymentRef: payment.providerPaymentRef } : {}),
      amountMinor: payment.amountMinor,
      idempotencyKey: payment.id,
    });
    if (result.status !== 'refunded') return false;
    return await deps.payments.markRefunded(payment.id, result.refundRef);
  } catch (error) {
    deps.report('A refund could not be sent. It will be tried again.', { paymentId, error });
    return false;
  }
}

/** Tries again for money that could not be returned the first time, oldest first. */
export async function retryRefunds(
  deps: RefundDeps,
  limit: number,
): Promise<{ tried: number; refunded: number }> {
  const waiting = await deps.payments.listRefundPending(limit);
  let refunded = 0;
  for (const payment of waiting) {
    if (await sendRefund(deps, payment.id)) refunded++;
  }
  return { tried: waiting.length, refunded };
}

/** What cancelling an order does about the money: record that it is owed, then send it back. */
export function orderRefunds(deps: RefundDeps): OrderRefunds {
  return {
    owe: (paymentId: string, tx: TransactionHandle, who = {}) =>
      deps.payments.markRefundDue(paymentId, { reason: 'cancelled', ...who }, tx),
    send: (paymentId: string) => sendRefund(deps, paymentId),
    async stateOf(paymentId: string) {
      const status = (await deps.payments.findById(paymentId))?.status;
      if (status === 'refund_pending') return { status: 'pending' };
      return status === 'refunded' ? { status: 'refunded' } : null;
    },
  };
}
