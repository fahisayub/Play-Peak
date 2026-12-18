import type {
  CartProblem,
  CreateOrderBody,
  DealCopy,
  DealPrice,
  GiftWrapCopy,
} from '@playpeak/shared';
import { DEFAULT_COUNTRY, DEFAULT_CURRENCY, priceGiftWrap } from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import { loadCart, priceCart, problemsFor, reservedMessage } from '../carts';
import type { PaymentRecord } from '../payments';
import type { ProductStockRecord } from '../products';
import type { CheckoutDeps } from './checkout.deps';
import { completeCheckout } from './complete-checkout';
import { openPayment, renewHold } from './open-payment';
import { settleOpenPayment, closePayment, SERVICE_DOWN } from './settle-open';
import { paymentRequest, startedPayment, type Payer } from './started-payment';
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

/** A payment still waiting: its window is opened again if the provider can, after asking if it was paid. */
async function waitingAnswer(
  deps: CheckoutDeps,
  payment: PaymentRecord,
  email: string,
): Promise<PlaceResult> {
  const processing = { status: 'processing', paymentId: payment.id } as const;
  const provider = deps.registry.get(payment.provider);
  const started = startedPayment(payment, email);
  if (!provider || !started) return processing;
  try {
    const checked = await provider.check(started, { capture: true });
    if (checked.state === 'paid') {
      const done = await completeCheckout(deps, payment.id, { charge: checked.charge });
      if (done.kind === 'order') return { status: 'completed', order: done.order, created: false };
      if (done.kind === 'out_of_stock') throw new AppError('OUT_OF_STOCK', OUT_OF_STOCK_MESSAGE);
      return processing;
    }
    const clientData = await provider.resume(started);
    if (!clientData) return processing;
    await renewHold(deps, payment);
    return { status: 'requires_action', paymentId: payment.id, provider: provider.id, clientData };
  } catch (error) {
    if (error instanceof AppError) throw error;
    return processing;
  }
}

/** What a repeated key answers: the first result again (docs/API.md §6). */
async function answerFor(
  deps: CheckoutDeps,
  payment: PaymentRecord,
  email: string,
): Promise<PlaceResult> {
  if (payment.status === 'pending') return waitingAnswer(deps, payment, email);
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

/** What stops checkout, the most final reason first: gone, then short, then held by others, then a new price. */
function firstBlock(lines: readonly { problems: CartProblem[]; product: ProductStockRecord }[]) {
  const having = (problem: CartProblem) => lines.find((line) => line.problems.includes(problem));
  if (having('UNAVAILABLE'))
    return new AppError('PRODUCT_UNAVAILABLE', 'A game in your cart is not available now.');
  if (having('NOT_ENOUGH_STOCK'))
    return new AppError('OUT_OF_STOCK', 'There is not enough stock for a game in your cart.');
  const held = having('RESERVED')?.product;
  if (held)
    return new AppError('STOCK_RESERVED', reservedMessage(held.name, held.stock - held.reserved));
  if (having('PRICE_CHANGED'))
    return new AppError('CART_CHANGED', 'A price changed. Please review your cart.');
  return null;
}

/** The cart as it is now, priced by the server. Throws the first thing that blocks checkout. */
async function pricedLines(deps: CheckoutDeps, userId: string) {
  const { lines, byId } = await loadCart(deps, userId);
  if (!lines.length) throw new AppError('VALIDATION_ERROR', 'Your cart is empty.');
  const found = lines.flatMap((line) => {
    const product = byId.get(line.productId);
    return product
      ? [{ product, quantity: line.quantity, problems: problemsFor(line, product) }]
      : [];
  });
  if (found.length < lines.length)
    throw new AppError('PRODUCT_UNAVAILABLE', 'A game in your cart is not available now.');
  const block = firstBlock(found);
  if (block) throw block;
  return found.map(({ product, quantity }) => ({ product, quantity }));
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
  how: { email: string; simulate: CreateOrderBody['payment']['simulate'] },
): Promise<PlaceResult> {
  const provider = checkedProvider(deps, payment.provider);
  const outcome = await provider
    .createPayment({ ...paymentRequest(payment, how.email), simulate: how.simulate })
    .catch(async (error: unknown) => {
      deps.report('The provider could not start a payment.', { paymentId: payment.id, error });
      await closePayment(deps, payment, 'The payment service could not be reached.');
      throw new AppError('PAYMENT_FAILED', SERVICE_DOWN);
    });
  if (outcome.providerRef) await deps.payments.setProviderRef(payment.id, outcome.providerRef);
  if (outcome.status === 'failed') {
    await closePayment(deps, payment, outcome.reason);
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
  payer: Payer,
  body: CreateOrderBody,
): Promise<PlaceResult> {
  const userId = payer.id;
  const seen = await deps.payments.findByKey(userId, body.idempotencyKey);
  if (seen) return answerFor(deps, seen, payer.email);
  const earlier = await settleOpenPayment(deps, userId);
  if (earlier) return { status: 'completed', order: earlier, created: false };

  const priced = await pricedLines(deps, userId);
  const price = priceCart(priced, await deps.bundleCategoryId());
  const giftWrap = priceGiftWrap(body.gift);
  const totalMinor = totalWith(price, giftWrap);
  checkedTotal(totalMinor, body.expectedTotalMinor);
  const address = await checkedAddress(deps, userId, body.addressId);
  const provider = checkedProvider(deps, body.payment.provider);
  const { payment, created } = await openPayment(deps, {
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
  if (!created) return answerFor(deps, payment, payer.email);
  return takePayment(deps, payment, { email: payer.email, simulate: body.payment.simulate });
}
