import { type PaymentStatus } from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import { PaymentProofError, type CheckResult } from '../../platform/payments/payment.port';
import type { PaymentRecord } from '../payments';
import type { CheckoutDeps } from './checkout.deps';
import { completeCheckout } from './complete-checkout';
import { startedPayment } from './started-payment';

/** A shopper's screen asks often; the provider is asked about one payment at most this often. */
const CHECK_GAP_MS = 10_000;

export interface PaymentStatusView {
  status: PaymentStatus;
  orderId?: string;
}

async function viewOf(deps: CheckoutDeps, id: string): Promise<PaymentStatusView> {
  const payment = await deps.payments.findById(id);
  if (!payment) throw new AppError('NOT_FOUND', "We couldn't find that payment.");
  if (payment.status !== 'completed') return { status: payment.status };
  const order = await deps.orders.findByPaymentId(payment.id);
  return { status: payment.status, ...(order ? { orderId: order.id } : {}) };
}

async function ownPayment(deps: CheckoutDeps, userId: string, id: string): Promise<PaymentRecord> {
  const payment = await deps.payments.findOwned(userId, id);
  if (!payment) throw new AppError('NOT_FOUND', "We couldn't find that payment.");
  return payment;
}

/** Acts on what the provider said: a payment it says is paid becomes an order, or a refund if we had closed it. */
async function applyCheck(deps: CheckoutDeps, payment: PaymentRecord, result: CheckResult) {
  if (result.state === 'paid') await completeCheckout(deps, payment.id, { charge: result.charge });
}

/**
 * Where the shopper's own payment stands. While it is waiting, the provider is asked directly, at most once
 * every ten seconds, so a payment finishes even if the browser and the webhook both failed to tell us.
 */
export async function paymentStatus(
  deps: CheckoutDeps,
  userId: string,
  paymentId: string,
): Promise<PaymentStatusView> {
  const payment = await ownPayment(deps, userId, paymentId);
  const provider = deps.registry.get(payment.provider);
  const started = startedPayment(payment);
  if (
    payment.status === 'pending' &&
    provider &&
    started &&
    (await deps.payments.claimCheck(payment.id, deps.now(), CHECK_GAP_MS))
  ) {
    try {
      await applyCheck(deps, payment, await provider.check(started, { capture: true }));
    } catch {
      // The provider cannot be reached right now. The next read, the webhook or the sweeper finishes it.
    }
  }
  return viewOf(deps, paymentId);
}

/**
 * The shopper's browser says it paid. That is only a hint: the provider checks the proof and is asked
 * directly, and only its answer counts (spec 007, RZP-5).
 */
export async function confirmPayment(
  deps: CheckoutDeps,
  who: { userId: string; paymentId: string },
  proof: Record<string, string>,
): Promise<PaymentStatusView> {
  const payment = await ownPayment(deps, who.userId, who.paymentId);
  const provider = deps.registry.get(payment.provider);
  const started = startedPayment(payment);
  if (provider && started && (payment.status === 'pending' || payment.status === 'failed')) {
    try {
      const capture = payment.status === 'pending';
      await applyCheck(deps, payment, await provider.verifyReturn(started, proof, { capture }));
    } catch (error) {
      if (error instanceof PaymentProofError) {
        deps.report('A payment confirmation did not match its payment.', { paymentId: payment.id });
        throw new AppError('VALIDATION_ERROR', 'We could not confirm that payment.');
      }
      // The provider cannot be reached right now: the payment stays waiting and is finished later.
    }
  }
  return viewOf(deps, payment.id);
}

/** The payment the shopper started and has not finished, so checkout can say it is still being confirmed. */
export async function openPaymentOf(deps: CheckoutDeps, userId: string) {
  const open = await deps.payments.findPending(userId);
  return open ? { paymentId: open.id, createdAt: open.createdAt.toISOString() } : null;
}
