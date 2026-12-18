import { AppError } from '../../platform/http/app-error';
import type { CheckoutDeps } from './checkout.deps';
import { completeCheckout } from './complete-checkout';
import { sendRefund } from './refunds';
import { closePayment } from './settle-open';
import { startedPayment } from './started-payment';

const notFound = () => new AppError('NOT_FOUND', "We couldn't find that payment.");

/**
 * "Check with the provider now": asks about a waiting payment and acts on the answer exactly as a webhook would,
 * then notes on the timeline who asked and what was said (spec 007, RZP-17).
 */
export async function checkNow(deps: CheckoutDeps, paymentId: string, staffId: string) {
  const payment = await deps.payments.findById(paymentId);
  if (!payment) throw notFound();
  if (payment.status !== 'pending') {
    throw new AppError('INVALID_STATE', 'This payment is not waiting for anything.');
  }
  const started = startedPayment(payment);
  const provider = deps.registry.get(payment.provider);
  if (!started || !provider) {
    await closePayment(deps, payment, 'The payment was not completed.');
    return;
  }
  const result = await provider.check(started, { capture: true }).catch((error: unknown) => {
    deps.report('Staff could not ask a provider about a payment.', { paymentId, error });
    throw new AppError(
      'PAYMENT_FAILED',
      'We could not reach the payment service. Please try again.',
    );
  });
  const said = { paid: 'paid', open: 'still waiting', closed: 'closed' }[result.state];
  await deps.payments.addHistory(paymentId, {
    event: 'checked',
    by: staffId,
    note: `Provider says: ${said}.`,
  });
  if (result.state === 'paid') await completeCheckout(deps, paymentId, { charge: result.charge });
  if (result.state === 'closed') await closePayment(deps, payment, result.reason);
}

/** "Try the refund again": only while money is owed. The payment's id is the key, so it can never pay twice. */
export async function retryRefund(deps: CheckoutDeps, paymentId: string, staffId: string) {
  const payment = await deps.payments.findById(paymentId);
  if (!payment) throw notFound();
  if (payment.status !== 'refund_pending') {
    throw new AppError('INVALID_STATE', 'No refund is due for this payment.');
  }
  await deps.payments.addHistory(paymentId, { event: 'refund_retried', by: staffId });
  await sendRefund(deps, paymentId);
}
