import type { CheckoutDeps, CompletionResult, PaidNews } from './checkout.deps';
import type { PaymentRecord } from '../payments';
import { sendRefund } from './refunds';

/** Thrown inside the transaction to undo it when a game sold out while the shopper was paying. */
class StockShort extends Error {}

const totalOf = (payment: PaymentRecord) => payment.amountMinor;

/** A charge is for this payment only if it is for exactly the amount and currency we asked for. */
const matches = (payment: PaymentRecord, charge: PaidNews['charge']) =>
  !charge || (charge.amountMinor === payment.amountMinor && charge.currency === payment.currency);

async function existingOrder(deps: CheckoutDeps, paymentId: string): Promise<CompletionResult> {
  const order = await deps.orders.findByPaymentId(paymentId);
  return order ? { kind: 'order', order, created: false } : { kind: 'ignored' };
}

/** Money arrived for a payment we had closed: it is owed back, whatever the shopper's screen says. */
async function refundLate(
  deps: CheckoutDeps,
  payment: PaymentRecord,
  news: PaidNews,
): Promise<CompletionResult> {
  if (!matches(payment, news.charge)) {
    deps.report('A provider reported a different amount or currency. Nothing was refunded.', {
      paymentId: payment.id,
    });
    return { kind: 'ignored' };
  }
  const { event, charge } = news;
  const owed = await deps.database.runInTransaction(async (tx) => {
    if (event && !(await deps.payments.recordEvent({ ...event, paymentId: payment.id }, tx))) {
      return false;
    }
    return deps.payments.markRefundDue(payment.id, { reason: 'late_payment', charge }, tx);
  });
  if (owed) await sendRefund(deps, payment.id);
  return { kind: 'late_refund' };
}

/** Returns the money for a payment whose games are gone. A refund that fails now is tried again later. */
async function refundForStock(deps: CheckoutDeps, payment: PaymentRecord, news: PaidNews) {
  await deps.products.releaseStock(payment.items, payment.id);
  if (news.charge) await deps.payments.setCharge(payment.id, news.charge);
  if (await deps.payments.markRefundDue(payment.id, { reason: 'stock' })) {
    await sendRefund(deps, payment.id);
  }
}

/** Everything that must happen together: claim the payment, take the stock, make the order, empty those cart lines. */
async function placeInTransaction(
  deps: CheckoutDeps,
  work: { payment: PaymentRecord; orderNumber: string; news: PaidNews },
): Promise<CompletionResult> {
  const { payment, orderNumber } = work;
  const { event, charge } = work.news;
  return deps.database.runInTransaction(async (tx): Promise<CompletionResult> => {
    if (event && !(await deps.payments.recordEvent({ ...event, paymentId: payment.id }, tx))) {
      return { kind: 'duplicate' };
    }
    if (!(await deps.payments.claimCompleted(payment.id, charge, tx))) return { kind: 'ignored' };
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
          ...(charge ? { method: charge.method } : {}),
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

async function afterClaimLost(
  deps: CheckoutDeps,
  paymentId: string,
  news: PaidNews,
): Promise<CompletionResult> {
  const now = await deps.payments.findById(paymentId);
  if (now?.status === 'failed') return refundLate(deps, now, news);
  return existingOrder(deps, paymentId);
}

/**
 * Turns a paid payment into an order. Safe to call twice, and from the shopper's request and the provider's
 * webhook at the same moment: only the call that moves the payment from pending makes the order (CHK-2).
 */
export async function completeCheckout(
  deps: CheckoutDeps,
  paymentId: string,
  news: PaidNews = {},
): Promise<CompletionResult> {
  const payment = await deps.payments.findById(paymentId);
  if (!payment) return { kind: 'ignored' };
  if (payment.status === 'completed') return existingOrder(deps, paymentId);
  if (payment.status === 'failed') return refundLate(deps, payment, news);
  if (payment.status !== 'pending') return { kind: 'ignored' };
  if (!matches(payment, news.charge)) {
    deps.report('A provider reported a different amount or currency. No order was made.', {
      paymentId,
    });
    return { kind: 'ignored' };
  }

  const orderNumber = await deps.nextOrderNumber();
  try {
    const result = await placeInTransaction(deps, { payment, orderNumber, news });
    // Another call claimed it first: its order is the answer. Or it was closed while we worked.
    return result.kind === 'ignored' ? await afterClaimLost(deps, paymentId, news) : result;
  } catch (error) {
    if (!(error instanceof StockShort)) throw error;
    await refundForStock(deps, payment, news);
    return { kind: 'out_of_stock' };
  }
}
