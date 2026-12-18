import type { WebhookEvent } from '../../platform/payments/payment.port';
import type { PaymentHistoryEntry } from '../payments';
import type { CheckoutDeps } from './checkout.deps';

type RefundEvent = Extract<WebhookEvent, { kind: 'refund' }>;

/** Adds a line to the timeline once per event, even if the provider delivers the event again. */
async function noteOnce(
  deps: CheckoutDeps,
  note: {
    paymentId: string;
    mark: { provider: string; eventId: string };
    entry: Omit<PaymentHistoryEntry, 'at'>;
  },
): Promise<boolean> {
  const { paymentId, mark, entry } = note;
  return deps.database.runInTransaction(async (tx) => {
    if (!(await deps.payments.recordEvent({ ...mark, paymentId }, tx))) return false;
    await deps.payments.addHistory(paymentId, entry, tx);
    return true;
  });
}

/**
 * The provider says a refund was paid out or failed. One we asked for is simply finished; one we did not ask
 * for (made by hand in the provider's dashboard) is noted on the timeline and reported, so staff can deal with
 * the order (spec 007, edge case 44).
 */
export async function handleRefundEvent(
  deps: CheckoutDeps,
  providerId: string,
  event: RefundEvent,
): Promise<void> {
  const payment = await deps.payments.findByProviderPaymentRef(
    providerId,
    event.providerPaymentRef,
  );
  if (!payment) return;
  const mark = { provider: providerId, eventId: event.eventId };
  if (event.outcome === 'failed') {
    if (await noteOnce(deps, { paymentId: payment.id, mark, entry: { event: 'refund_failed' } })) {
      deps.report('A refund failed at the provider. It needs a look in their dashboard.', {
        paymentId: payment.id,
      });
    }
    return;
  }
  if (payment.status === 'refund_pending') {
    await deps.payments.markRefunded(payment.id, event.refundRef);
  } else if (payment.status !== 'refunded') {
    if (
      await noteOnce(deps, { paymentId: payment.id, mark, entry: { event: 'refunded_outside' } })
    ) {
      deps.report('A refund was made outside the shop. The order may need a look.', {
        paymentId: payment.id,
      });
    }
  }
}
