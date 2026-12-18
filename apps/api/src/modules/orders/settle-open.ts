import { AppError } from '../../platform/http/app-error';
import type { PaymentRecord } from '../payments';
import type { CheckoutDeps } from './checkout.deps';
import { completeCheckout } from './complete-checkout';
import type { OrderRecord } from './order.repository';
import { startedPayment } from './started-payment';

const SOLD_OUT = 'A game sold out while you were paying. Your payment will be refunded.';
export const SERVICE_DOWN = 'We could not reach the payment service. Please try again.';

/** Closes a payment we are giving up on, and lets go of its games. Returns whether this call closed it. */
export async function closePayment(
  deps: CheckoutDeps,
  payment: PaymentRecord,
  reason: string,
): Promise<boolean> {
  const closed = await deps.database.runInTransaction(async (tx) => {
    const changed = await deps.payments.markFailed(payment.id, reason, tx);
    if (changed) await deps.products.releaseStock(payment.items, payment.id, tx);
    return changed;
  });
  return closed;
}

/** Asks the provider whether an older payment was paid, and makes its order if so. */
async function orderIfPaid(deps: CheckoutDeps, open: PaymentRecord): Promise<OrderRecord | null> {
  const started = startedPayment(open);
  const provider = deps.registry.get(open.provider);
  if (!started || !provider) return null;
  let result;
  try {
    result = await provider.check(started, { capture: true });
  } catch (error) {
    deps.report('Could not ask the provider about an open payment.', { paymentId: open.id, error });
    throw new AppError('PAYMENT_FAILED', SERVICE_DOWN);
  }
  if (result.state !== 'paid') return null;
  const done = await completeCheckout(deps, open.id, { charge: result.charge });
  if (done.kind === 'out_of_stock') throw new AppError('OUT_OF_STOCK', SOLD_OUT);
  return done.kind === 'order' ? done.order : null;
}

/**
 * A shopper may have one open payment (spec 007, RZP-8). Before a new checkout starts, the older one is asked
 * about: if it was paid, its order is made and returned; otherwise it is closed. If the provider cannot be
 * asked, nothing new starts, so a payment that may be paid is never replaced by a second one.
 */
export async function settleOpenPayment(
  deps: CheckoutDeps,
  userId: string,
): Promise<OrderRecord | null> {
  const open = await deps.payments.findPending(userId);
  if (!open) return null;
  const order = await orderIfPaid(deps, open);
  if (order) return order;
  await closePayment(deps, open, 'Replaced by a newer checkout.');
  return null;
}
