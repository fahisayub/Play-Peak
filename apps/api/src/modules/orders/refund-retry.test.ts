import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop } from '../../../test/shop-fixture';
import { createFakeProvider } from '../../platform/payments/providers/fake/fake.provider';
import type { PaymentProvider } from '../../platform/payments/payment.port';
import { createPaymentRegistry } from '../../platform/payments/payment.registry';
import { nextOrderNumber } from '../../platform/database';
import { createMongoAddressRepository } from '../addresses';
import { createMongoCartRepository } from '../carts';
import { createMongoPaymentRepository } from '../payments';
import { createMongoProductRepository } from '../products';
import type { CheckoutDeps } from './checkout.deps';
import { createCheckoutService } from './checkout.service';
import { createMongoOrderRepository } from './order.repository.mongo';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());

/** Checkout wired to the real database but a payment provider whose refund can be made to fail. */
function checkoutWithRefund(refund: PaymentProvider['refund']) {
  const { connection } = shop.c.database;
  const fake = createFakeProvider({ webhookSecret: 'x', production: false });
  const provider: PaymentProvider = { ...fake, refund };
  const deps: CheckoutDeps = {
    database: shop.c.database,
    orders: createMongoOrderRepository(connection),
    payments: createMongoPaymentRepository(connection),
    carts: createMongoCartRepository(connection),
    addresses: createMongoAddressRepository(connection),
    products: createMongoProductRepository(connection),
    registry: createPaymentRegistry(['fake'], { fake: () => provider }),
    bundleCategoryId: async () => null,
    nextOrderNumber: () => nextOrderNumber(connection),
    now: () => new Date(),
    report: () => {},
    presentOrder: async () => {
      throw new Error('not needed here');
    },
  };
  return { service: createCheckoutService(deps), deps };
}

/** A shopper whose paid game sold out: the payment is waiting to be refunded, and the stock was taken by someone else. */
async function soldOutPurchase(service: ReturnType<typeof checkoutWithRefund>['service']) {
  await shop.setStock('hydraulic-crane', 1);
  const buyer = await shop.shopper();
  const game = await shop.product('hydraulic-crane');
  await buyer.put(`/cart/items/${game.id}`, { quantity: 1 });
  const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id;
  const placed = await service.place(buyer, {
    addressId,
    expectedTotalMinor: game.priceMinor,
    idempotencyKey: randomUUID(),
    payment: { provider: 'fake', simulate: 'delayed' },
  });
  if (placed.status !== 'requires_action') throw new Error('expected a payment that waits');
  await shop.setStock('hydraulic-crane', 0);
  return { paymentId: placed.paymentId };
}

describe('a refund that does not go through', () => {
  it('leaves the payment as refund_pending, and the daily job returns the money later', async () => {
    let working = false;
    const { service, deps } = checkoutWithRefund(async () => {
      if (!working) throw new Error('The provider is down.');
      return { status: 'refunded' };
    });
    const { paymentId } = await soldOutPurchase(service);

    const { completeCheckout } = await import('./complete-checkout');
    expect(await completeCheckout(deps, paymentId)).toEqual({ kind: 'out_of_stock' });
    expect((await deps.payments.findById(paymentId))?.status).toBe('refund_pending');

    expect(await service.retryRefunds(10)).toEqual({ tried: 1, refunded: 0 });
    expect((await deps.payments.findById(paymentId))?.status).toBe('refund_pending');

    working = true;
    expect(await service.retryRefunds(10)).toEqual({ tried: 1, refunded: 1 });
    expect((await deps.payments.findById(paymentId))?.status).toBe('refunded');
    expect(await service.retryRefunds(10)).toEqual({ tried: 0, refunded: 0 });
  });

  it('is refunded straight away when the provider answers at once', async () => {
    const { service, deps } = checkoutWithRefund(async () => ({ status: 'refunded' }));
    const { paymentId } = await soldOutPurchase(service);
    const { completeCheckout } = await import('./complete-checkout');
    expect(await completeCheckout(deps, paymentId)).toEqual({ kind: 'out_of_stock' });
    expect((await deps.payments.findById(paymentId))?.status).toBe('refunded');
  });

  it('is left waiting when the provider itself says the refund is still pending', async () => {
    const { service, deps } = checkoutWithRefund(async () => ({ status: 'refund_pending' }));
    const { paymentId } = await soldOutPurchase(service);
    const { completeCheckout } = await import('./complete-checkout');
    await completeCheckout(deps, paymentId);
    expect((await deps.payments.findById(paymentId))?.status).toBe('refund_pending');
  });
});
