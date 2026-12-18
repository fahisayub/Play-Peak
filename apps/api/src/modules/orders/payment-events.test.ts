import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startShop, type Shop } from '../../../test/shop-fixture';
import {
  chargeFor,
  pressPay,
  scriptedCheckout,
  type Attempt,
  type Scripted,
} from '../../../test/scripted-checkout';
import type { WebhookEvent } from '../../platform/payments/payment.port';

/** Each kind of webhook event, and what a cancellation does with the money (spec 007, RZP-6 and RZP-9). */
let shop: Shop;
let kit: Scripted;
const clock = { now: new Date() };
const GAME = 'catan';
const MINUTES = 60_000;

beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());
beforeEach(async () => {
  clock.now = new Date();
  kit = scriptedCheckout(shop, clock);
  const { connection } = shop.c.database;
  await connection.collection('products').updateMany({}, { $set: { holds: [] } });
  await connection.collection('payments').deleteMany({});
  await shop.setStock(GAME, 10);
});

const deliver = (event: WebhookEvent) => {
  kit.script.event = event;
  return kit.service.webhook('scripted', Buffer.from('{}'), {});
};
const ref = (attempt: Attempt) => `order_${attempt.paymentId}`;
const paidEvent = (attempt: Attempt, charge = chargeFor(attempt.amountMinor)): WebhookEvent => ({
  kind: 'paid',
  eventId: randomUUID(),
  providerRef: ref(attempt),
  charge,
});
const stored = (attempt: Attempt) => kit.deps.payments.findById(attempt.paymentId);
const orderOf = (attempt: Attempt) => kit.deps.orders.findByPaymentId(attempt.paymentId);

describe('news that a payment was paid', () => {
  it('makes the order, once, however many events say it', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    const charge = chargeFor(attempt.amountMinor);
    await deliver(paidEvent(attempt, charge));
    await deliver(paidEvent(attempt, charge));
    expect(await orderOf(attempt)).not.toBeNull();
    expect((await shop.product(GAME)).stock).toBe(9);
  });

  it('makes no order for a different amount', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    await deliver(paidEvent(attempt, chargeFor(1)));
    expect(await orderOf(attempt)).toBeNull();
    expect(kit.script.reports[0]).toContain('different amount');
  });
});

describe('an event that only says something changed', () => {
  const recheck = (attempt: Attempt): WebhookEvent => ({
    kind: 'recheck',
    eventId: randomUUID(),
    providerRef: ref(attempt),
  });

  it('asks the gateway, taking money that was set aside, and finishes a paid one', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = { state: 'paid', charge: chargeFor(attempt.amountMinor) };
    await deliver(recheck(attempt));
    expect(kit.script.checks).toEqual([{ providerRef: ref(attempt), capture: true }]);
    expect(await orderOf(attempt)).not.toBeNull();
  });

  it('answers with an error when the gateway cannot be asked, so the event is sent again', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = new Error('timeout');
    await expect(deliver(recheck(attempt))).rejects.toThrow();
  });

  it('does not take set-aside money for a payment we closed', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    await kit.deps.payments.markFailed(attempt.paymentId, 'Not completed.');
    await deliver(recheck(attempt));
    expect(kit.script.checks).toEqual([{ providerRef: ref(attempt), capture: false }]);
  });

  it('does nothing for a payment that is already an order', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    await deliver(paidEvent(attempt));
    kit.script.checks = [];
    await deliver(recheck(attempt));
    expect(kit.script.checks).toEqual([]);
  });
});

describe('an event for an order we have never heard of', () => {
  const stranger = (at?: Date): WebhookEvent => ({
    kind: 'paid',
    eventId: randomUUID(),
    providerRef: 'order_not_ours',
    ...(at ? { at } : {}),
  });

  it('is refused while it is young, in case our record is a moment behind', async () => {
    await expect(
      deliver(stranger(new Date(clock.now.getTime() - 5 * MINUTES))),
    ).rejects.toMatchObject({
      code: 'INTERNAL',
    });
  });

  it('is accepted and reported once it is old, so the gateway does not switch our webhook off', async () => {
    await expect(
      deliver(stranger(new Date(clock.now.getTime() - 16 * MINUTES))),
    ).resolves.toBeUndefined();
    expect(kit.script.reports).toHaveLength(1);
  });
});

describe('news about a refund', () => {
  async function paidOrder() {
    const attempt = await pressPay(shop, kit, GAME);
    const charge = chargeFor(attempt.amountMinor);
    await deliver(paidEvent(attempt, charge));
    return { attempt, charge };
  }
  const refundEvent = (ref: string, outcome: 'processed' | 'failed'): WebhookEvent => ({
    kind: 'refund',
    eventId: randomUUID(),
    providerPaymentRef: ref,
    refundRef: 'rfnd_1',
    outcome,
  });

  it('marks an owed refund as returned', async () => {
    const { attempt, charge } = await paidOrder();
    await kit.deps.payments.markRefundDue(attempt.paymentId, { reason: 'cancelled' });
    await deliver(refundEvent(charge.providerPaymentRef, 'processed'));
    expect(await stored(attempt)).toMatchObject({ status: 'refunded', refundRef: 'rfnd_1' });
  });

  it('flags a refund somebody made by hand in the gateway’s dashboard', async () => {
    const { attempt, charge } = await paidOrder();
    await deliver(refundEvent(charge.providerPaymentRef, 'processed'));
    expect((await stored(attempt))?.history.at(-1)?.event).toBe('refunded_outside');
    expect(kit.script.reports).toHaveLength(1);
  });

  it('flags a refund that failed, once, even if the event is delivered twice', async () => {
    const { attempt, charge } = await paidOrder();
    const event = refundEvent(charge.providerPaymentRef, 'failed');
    await deliver(event);
    await deliver(event);
    const failures = (await stored(attempt))?.history.filter((e) => e.event === 'refund_failed');
    expect(failures).toHaveLength(1);
  });

  it('ignores a refund for a charge that is not ours', async () => {
    await expect(deliver(refundEvent('pay_unknown', 'processed'))).resolves.toBeUndefined();
  });
});

describe('cancelling a paid order', () => {
  async function placed() {
    const attempt = await pressPay(shop, kit, GAME);
    await deliver(paidEvent(attempt));
    const order = await orderOf(attempt);
    if (!order) throw new Error('no order');
    return { attempt, orderId: order.id };
  }

  it('returns the stock and the whole amount', async () => {
    const { attempt, orderId } = await placed();
    await kit.orderService.cancel(attempt.buyer.id, orderId);
    expect(await stored(attempt)).toMatchObject({ status: 'refunded', refundReason: 'cancelled' });
    expect(kit.script.refunds).toHaveLength(1);
    expect((await shop.product(GAME)).stock).toBe(10);
  });

  it('pays back once when Cancel is pressed twice at the same moment', async () => {
    const { attempt, orderId } = await placed();
    const results = await Promise.allSettled([
      kit.orderService.cancel(attempt.buyer.id, orderId),
      kit.orderService.cancel(attempt.buyer.id, orderId),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(kit.script.refunds).toHaveLength(1);
  });

  it('still cancels when the gateway is down, and keeps the money owed for a retry', async () => {
    const { attempt, orderId } = await placed();
    kit.script.refund = new Error('timeout');
    await kit.orderService.cancel(attempt.buyer.id, orderId);
    expect((await stored(attempt))?.status).toBe('refund_pending');
    kit.script.refund = 'refunded';
    expect(await kit.service.retryRefunds(10)).toEqual({ tried: 1, refunded: 1 });
    expect((await stored(attempt))?.status).toBe('refunded');
  });
});
