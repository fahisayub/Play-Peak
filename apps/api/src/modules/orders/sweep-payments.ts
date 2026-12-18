import type { PaymentRecord } from '../payments';
import type { CheckoutDeps } from './checkout.deps';
import { completeCheckout } from './complete-checkout';
import { retryRefunds } from './refunds';
import { closePayment } from './settle-open';
import { startedPayment } from './started-payment';

/** A payment is the sweeper's concern once it has waited this long: the shopper's own screen had its chance. */
const SETTLE_AFTER_MS = 15 * 60_000;
/** One that is still unpaid after this long is given up on. */
const GIVE_UP_AFTER_MS = 24 * 60 * 60_000;

export interface SweepResult {
  checked: number;
  completed: number;
  closed: number;
  refunded: number;
}

type Outcome = 'completed' | 'closed' | 'left';

/** Asks the provider about one waiting payment and settles it if the answer is final. */
async function settle(deps: CheckoutDeps, payment: PaymentRecord): Promise<Outcome> {
  const started = startedPayment(payment);
  const provider = deps.registry.get(payment.provider);
  // It never reached the provider (our save failed after the order was made there): nothing can be paid.
  if (!started || !provider) {
    return (await closePayment(deps, payment, 'The payment was not completed.'))
      ? 'closed'
      : 'left';
  }
  try {
    const result = await provider.check(started, { capture: true });
    if (result.state === 'paid') {
      await completeCheckout(deps, payment.id, { charge: result.charge });
      return 'completed';
    }
    const old = deps.now().getTime() - payment.createdAt.getTime() > GIVE_UP_AFTER_MS;
    if (result.state === 'closed' || old) {
      const reason = result.state === 'closed' ? result.reason : 'The payment was not completed.';
      return (await closePayment(deps, payment, reason)) ? 'closed' : 'left';
    }
  } catch (error) {
    deps.report('The sweeper could not ask a provider about a payment.', {
      paymentId: payment.id,
      error,
    });
  }
  return 'left';
}

/**
 * The safety net behind the webhook and the status reads (spec 007, RZP-7): finishes payments whose shopper
 * and webhook both went quiet, gives up on ones nobody paid, and tries owed refunds again. Safe to run twice
 * at once: every change it makes is claimed with a filter, so only one run wins each payment.
 */
export async function sweepPayments(deps: CheckoutDeps, limit: number): Promise<SweepResult> {
  const before = new Date(deps.now().getTime() - SETTLE_AFTER_MS);
  const waiting = await deps.payments.listPendingBefore(before, limit);
  const tally = { checked: waiting.length, completed: 0, closed: 0, refunded: 0 };
  for (const payment of waiting) {
    const outcome = await settle(deps, payment);
    if (outcome === 'completed') tally.completed++;
    if (outcome === 'closed') tally.closed++;
  }
  tally.refunded = (await retryRefunds(deps, limit)).refunded;
  return tally;
}
