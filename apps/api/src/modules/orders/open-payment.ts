import { AppError } from '../../platform/http/app-error';
import { assertCanBuy, reservedMessage } from '../carts';
import type { NewPayment, PaymentRecord } from '../payments';
import type { CheckoutDeps } from './checkout.deps';

/** Thrown inside the transaction to undo it when a game is being paid for by someone else. */
class NotFree extends Error {
  constructor(readonly productId: string) {
    super('Not enough free units.');
  }
}

/** Says why the units could not be held, from the product as it is now. */
async function whyNotFree(
  deps: CheckoutDeps,
  payment: NewPayment,
  productId: string,
): Promise<AppError> {
  const [product] = await deps.products.findStockByIds([productId], payment.userId);
  const line = payment.items.find((item) => item.productId === productId);
  if (!product || !line)
    return new AppError('PRODUCT_UNAVAILABLE', 'A game in your cart is not available now.');
  try {
    assertCanBuy(product, line.quantity);
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  // It came free again between the refusal and this read. The shopper only needs to press Pay once more.
  return new AppError('STOCK_RESERVED', reservedMessage(line.name, 0));
}

/**
 * Writes the pending payment and reserves its units, both or neither, before any provider is asked for money
 * (spec 007, RZP-16). A second click with the same key gets the first click's payment (`created: false`).
 */
export async function openPayment(
  deps: CheckoutDeps,
  payment: NewPayment,
): Promise<{ payment: PaymentRecord; created: boolean }> {
  try {
    const record = await deps.database.runInTransaction(async (tx) => {
      const saved = await deps.payments.create(payment, tx);
      const owner = { paymentId: saved.id, userId: payment.userId };
      const short = await deps.products.holdStock(payment.items, owner, tx);
      if (short) throw new NotFree(short);
      return saved;
    });
    return { payment: record, created: true };
  } catch (error) {
    const existing = await deps.payments.findByKey(payment.userId, payment.idempotencyKey);
    if (existing) return { payment: existing, created: false };
    if (!(error instanceof NotFree) && (await deps.payments.findPending(payment.userId))) {
      throw new AppError(
        'INVALID_STATE',
        'A payment is already in progress. Please try again in a moment.',
      );
    }
    if (error instanceof NotFree) throw await whyNotFree(deps, payment, error.productId);
    throw error;
  }
}

/** The shopper reopened their payment window: their hold is renewed, or the refusal says why it cannot be. */
export async function renewHold(deps: CheckoutDeps, payment: PaymentRecord): Promise<void> {
  const owner = { paymentId: payment.id, userId: payment.userId };
  const short = await deps.database.runInTransaction((tx) =>
    deps.products.holdStock(payment.items, owner, tx),
  );
  if (short) throw await whyNotFree(deps, payment, short);
}
