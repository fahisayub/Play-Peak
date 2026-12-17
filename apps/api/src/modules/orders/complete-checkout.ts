import type { CheckoutDeps, CompletionResult, EventMark } from './checkout.deps';
import type { PaymentRecord } from '../payments';

/** Thrown inside the transaction to undo it when a game sold out while the shopper was paying. */
class StockShort extends Error {}

const totalOf = (payment: PaymentRecord) => payment.amountMinor;

async function existingOrder(deps: CheckoutDeps, paymentId: string): Promise<CompletionResult> {
  const order = await deps.orders.findByPaymentId(paymentId);
  return order ? { kind: 'order', order, created: false } : { kind: 'ignored' };
}

/** Returns the money. A refund that does not go through stays `refund_pending` for the daily retry. */
async function refundPayment(deps: CheckoutDeps, payment: PaymentRecord): Promise<void> {
  if (!(await deps.payments.markRefundPending(payment.id))) return;
  const provider = deps.registry.get(payment.provider);
  if (!provider || !payment.providerRef) return;
  try {
    const result = await provider.refund({
      providerRef: payment.providerRef,
      amountMinor: payment.amountMinor,
      idempotencyKey: payment.id,
    });
    if (result.status === 'refunded') await deps.payments.markRefunded(payment.id);
  } catch {
    // Left as refund_pending on purpose: the daily job tries again.
  }
}

/** Everything that must happen together: claim the payment, take the stock, make the order, empty those cart lines. */
async function placeInTransaction(
  deps: CheckoutDeps,
  work: { payment: PaymentRecord; orderNumber: string; event?: EventMark },
): Promise<CompletionResult> {
  const { payment, orderNumber, event } = work;
  return deps.database.runInTransaction(async (tx): Promise<CompletionResult> => {
    if (event && !(await deps.payments.recordEvent({ ...event, paymentId: payment.id }, tx))) {
      return { kind: 'duplicate' };
    }
    if (!(await deps.payments.claimCompleted(payment.id, tx))) return { kind: 'ignored' };
    const owner = { paymentId: payment.id, userId: payment.userId };
    if (!(await deps.products.takeStock(payment.items, owner, tx))) throw new StockShort();
    const order = await deps.orders.create(
      {
        orderNumber,
        userId: payment.userId,
        items: payment.items,
        subtotalMinor: payment.subtotalMinor,
        discountMinor: payment.discountMinor,
        deals: payment.deals,
        giftWrap: payment.giftWrap,
        totalMinor: totalOf(payment),
        currency: payment.currency,
        address: payment.address,
        paymentId: payment.id,
        paymentResult: {
          provider: payment.provider,
          ...(payment.providerRef ? { providerRef: payment.providerRef } : {}),
          outcome: 'completed',
        },
        idempotencyKey: payment.idempotencyKey,
        placedAt: deps.now(),
      },
      tx,
    );
    await deps.carts.removeLines(
      payment.userId,
      payment.items.map((line) => line.productId),
      tx,
    );
    return { kind: 'order', order, created: true };
  });
}

/**
 * Turns a paid payment into an order. Safe to call twice, and from the shopper's request and the provider's
 * webhook at the same moment: only the call that moves the payment from pending makes the order (CHK-2).
 */
export async function completeCheckout(
  deps: CheckoutDeps,
  paymentId: string,
  event?: EventMark,
): Promise<CompletionResult> {
  const payment = await deps.payments.findById(paymentId);
  if (!payment) return { kind: 'ignored' };
  if (payment.status === 'completed') return existingOrder(deps, paymentId);
  if (payment.status !== 'pending') return { kind: 'ignored' };

  const orderNumber = await deps.nextOrderNumber();
  try {
    const result = await placeInTransaction(deps, { payment, orderNumber, event });
    // Another call claimed it first: its order is the answer.
    return result.kind === 'ignored' ? existingOrder(deps, paymentId) : result;
  } catch (error) {
    if (!(error instanceof StockShort)) throw error;
    await deps.products.releaseStock(payment.items, payment.id);
    await refundPayment(deps, payment);
    return { kind: 'out_of_stock' };
  }
}
