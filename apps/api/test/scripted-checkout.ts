import { randomUUID } from 'node:crypto';
import { ADDRESS, type Shop, type Shopper } from './shop-fixture';
import { nextOrderNumber } from '../src/platform/database';
import {
  PaymentProofError,
  type CheckResult,
  type PaymentProvider,
  type RefundRequest,
  type WebhookEvent,
} from '../src/platform/payments/payment.port';
import { createPaymentRegistry } from '../src/platform/payments/payment.registry';
import { createMongoAddressRepository } from '../src/modules/addresses';
import { createMongoCartRepository } from '../src/modules/carts';
import { createMongoPaymentRepository } from '../src/modules/payments';
import { createMongoProductRepository } from '../src/modules/products';
import { createMongoOrderRepository, createOrderService } from '../src/modules/orders';
import type { CheckoutDeps } from '../src/modules/orders/checkout.deps';
import { createCheckoutService } from '../src/modules/orders/checkout.service';
import { orderRefunds } from '../src/modules/orders/refunds';

/** What a test tells the stand-in gateway to do next, and what the gateway was asked to do. */
export interface Script {
  /** What the gateway answers when asked about a payment. An Error means it cannot be reached. */
  check: CheckResult | Error;
  refund: 'refunded' | Error;
  create: 'requires_action' | Error;
  /** The event the next webhook turns into. */
  event: WebhookEvent | null;
  checks: { providerRef: string; capture: boolean }[];
  refunds: RefundRequest[];
  reports: string[];
}

function scriptedProvider(script: Script): PaymentProvider {
  const answer = (providerRef: string, capture: boolean): CheckResult => {
    script.checks.push({ providerRef, capture });
    if (script.check instanceof Error) throw script.check;
    return script.check;
  };
  return {
    id: 'scripted',
    label: 'Scripted',
    mode: 'test',
    supports: () => true,
    async createPayment({ paymentId }) {
      if (script.create instanceof Error) throw script.create;
      return {
        status: 'requires_action',
        providerRef: `order_${paymentId}`,
        clientData: { orderId: `order_${paymentId}` },
      };
    },
    resume: async ({ providerRef }) => ({ orderId: providerRef }),
    check: async ({ providerRef }, { capture }) => answer(providerRef, capture),
    async verifyReturn({ providerRef }, proof, { capture }) {
      if (proof.signature !== 'good') throw new PaymentProofError('Bad signature.');
      return answer(providerRef, capture);
    },
    parseWebhook: () => script.event,
    async refund(request) {
      script.refunds.push(request);
      if (script.refund instanceof Error) throw script.refund;
      return { status: 'refunded', refundRef: `rfnd_${request.idempotencyKey}` };
    },
  };
}

/** Checkout and orders on the shop's real database, with the stand-in gateway and a clock the test can move. */
export function scriptedCheckout(shop: Shop, clock: { now: Date }) {
  const { connection } = shop.c.database;
  const script: Script = {
    check: { state: 'open' },
    refund: 'refunded',
    create: 'requires_action',
    event: null,
    checks: [],
    refunds: [],
    reports: [],
  };
  const provider = scriptedProvider(script);
  const orders = createMongoOrderRepository(connection);
  const payments = createMongoPaymentRepository(connection);
  const products = createMongoProductRepository(connection);
  const deps: CheckoutDeps = {
    database: shop.c.database,
    orders,
    payments,
    products,
    carts: createMongoCartRepository(connection),
    addresses: createMongoAddressRepository(connection),
    registry: createPaymentRegistry(['scripted'], { scripted: () => provider }),
    bundleCategoryId: async () => null,
    nextOrderNumber: () => nextOrderNumber(connection),
    now: () => clock.now,
    report: (message) => void script.reports.push(message),
    presentOrder: (order) => orderService.present(order),
  };
  const orderService = createOrderService({
    orders,
    products,
    database: shop.c.database,
    now: deps.now,
    refunds: orderRefunds(deps),
  });
  return { script, deps, orderService, service: createCheckoutService(deps) };
}

export type Scripted = ReturnType<typeof scriptedCheckout>;

/** A charge for exactly what a payment asked for. */
export const chargeFor = (amountMinor: number) => ({
  providerPaymentRef: `pay_${randomUUID()}`,
  method: 'upi' as const,
  amountMinor,
  currency: 'INR',
});

export interface Attempt {
  buyer: Shopper;
  paymentId: string;
  amountMinor: number;
  key: string;
  body: Parameters<Scripted['service']['place']>[1];
}

/** A new shopper with one game in the cart who has pressed Pay and is now in the gateway's window. */
export async function pressPay(shop: Shop, kit: Scripted, slug: string): Promise<Attempt> {
  const buyer = await shop.shopper();
  return pressPayAs(shop, kit, { buyer, slug });
}

export async function pressPayAs(
  shop: Shop,
  kit: Scripted,
  { buyer, slug }: { buyer: Shopper; slug: string },
): Promise<Attempt> {
  const game = await shop.product(slug);
  await buyer.put(`/cart/items/${game.id}`, { quantity: 1 });
  const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id as string;
  const key = randomUUID();
  const body = {
    addressId,
    expectedTotalMinor: game.priceMinor,
    idempotencyKey: key,
    payment: { provider: 'scripted' },
  };
  const placed = await kit.service.place(buyer, body);
  if (placed.status !== 'requires_action')
    throw new Error(`Expected a window, got ${placed.status}`);
  return { buyer, paymentId: placed.paymentId, amountMinor: game.priceMinor, key, body };
}
