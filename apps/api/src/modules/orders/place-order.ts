import type { CreateOrderBody, DealCopy, DealPrice, GiftWrapCopy } from '@playpeak/shared';
import { DEFAULT_COUNTRY, DEFAULT_CURRENCY, priceGiftWrap } from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import { loadCart, priceCart, problemsFor } from '../carts';
import type { PaymentRecord } from '../payments';
import type { ProductStockRecord } from '../products';
import type { CheckoutDeps } from './checkout.deps';
import { completeCheckout } from './complete-checkout';
import type { OrderRecord } from './order.repository';

export type PlaceResult =
  | { status: 'completed'; order: OrderRecord; created: boolean }
  | {
      status: 'requires_action';
      paymentId: string;
      provider: string;
      clientData: Record<string, string>;
    }
  | { status: 'processing'; paymentId: string };

const OUT_OF_STOCK_MESSAGE =
  'A game sold out while you were paying. Your payment will be refunded.';

/** What a repeated key answers: the first result again (API.md §6). */
async function answerFor(deps: CheckoutDeps, payment: PaymentRecord): Promise<PlaceResult> {
  if (payment.status === 'pending') return { status: 'processing', paymentId: payment.id };
  if (payment.status === 'completed') {
    const order = await deps.orders.findByPaymentId(payment.id);
    if (order) return { status: 'completed', order, created: false };
  }
  if (payment.status === 'failed') {
    throw new AppError(
      'PAYMENT_FAILED',
      payment.failureReason ?? 'The payment did not go through.',
    );
  }
  throw new AppError('OUT_OF_STOCK', OUT_OF_STOCK_MESSAGE);
}

/** The cart as it is now, priced by the server. Throws the first thing that blocks checkout. */
async function pricedLines(deps: CheckoutDeps, userId: string) {
  const { lines, byId } = await loadCart(deps, userId);
  if (!lines.length) throw new AppError('VALIDATION_ERROR', 'Your cart is empty.');
  const priced: { product: ProductStockRecord; quantity: number }[] = [];
  const blocks = { UNAVAILABLE: 0, NOT_ENOUGH_STOCK: 0, PRICE_CHANGED: 0 };
  for (const line of lines) {
    const product = byId.get(line.productId);
    if (!product) {
      blocks.UNAVAILABLE++;
      continue;
    }
    for (const problem of problemsFor(line, product)) blocks[problem]++;
    priced.push({ product, quantity: line.quantity });
  }
  if (blocks.UNAVAILABLE)
    throw new AppError('PRODUCT_UNAVAILABLE', 'A game in your cart is not available now.');
  if (blocks.NOT_ENOUGH_STOCK)
    throw new AppError('OUT_OF_STOCK', 'There is not enough stock for a game in your cart.');
  if (blocks.PRICE_CHANGED)
    throw new AppError('CART_CHANGED', 'A price changed. Please review your cart.');
  return priced;
}

/** The deal as the order will keep it: a copy, so later changes to the deal never alter it. */
function dealCopies(price: DealPrice): DealCopy[] {
  const { deal, discountMinor } = price;
  if (!deal.applied) return [];
  return [
    { id: deal.id, label: deal.label, percentOff: deal.percentOff, amountMinor: discountMinor },
  ];
}

/** What the cart costs plus the wrap, if one was chosen. The server's own sum, never the screen's (GIFT-4). */
const totalWith = (price: DealPrice, giftWrap: GiftWrapCopy | null): number =>
  price.totalMinor + (giftWrap?.priceMinor ?? 0);

/** What the shopper was shown must be what is charged. If the cart moved on, they review it first (BUN-12, GIFT-5). */
function checkedTotal(totalMinor: number, expectedTotalMinor: number): void {
  if (totalMinor !== expectedTotalMinor)
    throw new AppError('CART_CHANGED', 'Your total changed. Please review your cart.');
}

async function checkedAddress(deps: CheckoutDeps, userId: string, addressId: string) {
  const address = await deps.addresses.find(userId, addressId);
  if (!address)
    throw new AppError('VALIDATION_ERROR', 'Choose where to send it.', {
      addressId: 'Choose an address.',
    });
  const { id: _id, ...copy } = address;
  return copy;
}

function checkedProvider(deps: CheckoutDeps, id: string) {
  const provider = deps.registry.get(id);
  if (!provider || !provider.supports({ country: DEFAULT_COUNTRY, currency: DEFAULT_CURRENCY })) {
    throw new AppError('VALIDATION_ERROR', 'Choose a way to pay.', {
      payment: 'Choose a way to pay.',
    });
  }
  return provider;
}

/** Asks the provider and acts on its answer: failed stops, a further step is handed back, paid finishes the order. */
async function takePayment(
  deps: CheckoutDeps,
  payment: PaymentRecord,
  simulate: CreateOrderBody['payment']['simulate'],
): Promise<PlaceResult> {
  const provider = checkedProvider(deps, payment.provider);
  const outcome = await provider.createPayment({
    paymentId: payment.id,
    amountMinor: payment.amountMinor,
    currency: payment.currency,
    simulate,
  });
  if (outcome.providerRef) await deps.payments.setProviderRef(payment.id, outcome.providerRef);
  if (outcome.status === 'failed') {
    await deps.payments.markFailed(payment.id, outcome.reason);
    throw new AppError('PAYMENT_FAILED', outcome.reason);
  }
  if (outcome.status === 'requires_action') {
    const { clientData } = outcome;
    return { status: 'requires_action', paymentId: payment.id, provider: provider.id, clientData };
  }
  const done = await completeCheckout(deps, payment.id);
  if (done.kind === 'order')
    return { status: 'completed', order: done.order, created: done.created };
  if (done.kind === 'out_of_stock') throw new AppError('OUT_OF_STOCK', OUT_OF_STOCK_MESSAGE);
  return { status: 'processing', paymentId: payment.id };
}

/** Writes the pending payment, then takes the money and finishes the order. */
export async function placeOrder(
  deps: CheckoutDeps,
  userId: string,
  body: CreateOrderBody,
): Promise<PlaceResult> {
  const seen = await deps.payments.findByKey(userId, body.idempotencyKey);
  if (seen) return answerFor(deps, seen);

  const priced = await pricedLines(deps, userId);
  const price = priceCart(priced, await deps.bundleCategoryId());
  const giftWrap = priceGiftWrap(body.gift);
  const totalMinor = totalWith(price, giftWrap);
  checkedTotal(totalMinor, body.expectedTotalMinor);
  const address = await checkedAddress(deps, userId, body.addressId);
  const provider = checkedProvider(deps, body.payment.provider);
  const { payment, created } = await deps.payments.createOrFind({
    userId,
    provider: provider.id,
    amountMinor: totalMinor,
    subtotalMinor: price.subtotalMinor,
    discountMinor: price.discountMinor,
    deals: dealCopies(price),
    giftWrap,
    currency: DEFAULT_CURRENCY,
    items: priced.map(({ product, quantity }) => ({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      priceMinor: product.priceMinor,
      quantity,
      discountMinor: price.lineDiscounts[product.id] ?? 0,
    })),
    address,
    idempotencyKey: body.idempotencyKey,
  });
  // A second click that got past the first check lands here: it gets the first click's answer.
  if (!created) return answerFor(deps, payment);
  return takePayment(deps, payment, body.payment.simulate);
}
