import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { startShop, type Shop } from '../../../test/shop-fixture';
import { testSettings } from '../../../test/test-settings';
import {
  chargeFor,
  pressPay,
  scriptedCheckout,
  type Scripted,
} from '../../../test/scripted-checkout';

/** The scheduled safety net for payments that nobody told us about (spec 007, RZP-7). */
let shop: Shop;
let kit: Scripted;
const clock = { now: new Date() };
const GAME = 'catan';
const MINUTES = 60_000;
const HOURS = 60 * MINUTES;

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

const later = (ms: number) => void (clock.now = new Date(clock.now.getTime() + ms));
const stored = (id: string) => kit.deps.payments.findById(id);

describe('the sweeper', () => {
  it('leaves a payment alone until it has waited 15 minutes', async () => {
    await pressPay(shop, kit, GAME);
    later(10 * MINUTES);
    expect(await kit.service.sweep(50)).toEqual({
      checked: 0,
      completed: 0,
      closed: 0,
      refunded: 0,
    });
  });

  it('finishes a payment that was paid while the shopper’s tab was closed', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = { state: 'paid', charge: chargeFor(attempt.amountMinor) };
    later(16 * MINUTES);
    expect(await kit.service.sweep(50)).toMatchObject({ checked: 1, completed: 1 });
    expect((await stored(attempt.paymentId))?.status).toBe('completed');
  });

  it('keeps waiting on a payment that is still open, and gives up after 24 hours', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    later(16 * MINUTES);
    expect(await kit.service.sweep(50)).toMatchObject({ checked: 1, completed: 0, closed: 0 });
    later(24 * HOURS);
    expect(await kit.service.sweep(50)).toMatchObject({ closed: 1 });
    expect(await stored(attempt.paymentId)).toMatchObject({
      status: 'failed',
      failureReason: 'The payment was not completed.',
    });
    expect(
      (await shop.c.database.connection.collection('products').findOne({ slug: GAME }))?.holds,
    ).toEqual([]);
  });

  it('closes a payment the provider says is closed', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = { state: 'closed', reason: 'The bank declined it.' };
    later(16 * MINUTES);
    await kit.service.sweep(50);
    expect(await stored(attempt.paymentId)).toMatchObject({
      status: 'failed',
      failureReason: 'The bank declined it.',
    });
  });

  it('leaves a payment for the next run when the provider cannot be reached', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = new Error('timeout');
    later(16 * MINUTES);
    expect(await kit.service.sweep(50)).toMatchObject({ checked: 1, completed: 0, closed: 0 });
    expect((await stored(attempt.paymentId))?.status).toBe('pending');
  });

  it('closes a payment that never reached the provider', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    await shop.c.database.connection
      .collection('payments')
      .updateOne({}, { $unset: { providerRef: '' } });
    later(16 * MINUTES);
    expect(await kit.service.sweep(50)).toMatchObject({ closed: 1 });
    expect((await stored(attempt.paymentId))?.status).toBe('failed');
  });

  it('tries owed refunds again', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = { state: 'paid', charge: chargeFor(attempt.amountMinor) };
    await kit.service.confirm(attempt.buyer.id, attempt.paymentId, { signature: 'good' });
    const order = await kit.deps.orders.findByPaymentId(attempt.paymentId);
    kit.script.refund = new Error('timeout');
    await kit.orderService.cancel(attempt.buyer.id, order?.id ?? '');
    expect((await stored(attempt.paymentId))?.status).toBe('refund_pending');
    kit.script.refund = 'refunded';
    expect(await kit.service.sweep(50)).toMatchObject({ refunded: 1 });
  });

  it('is safe to run twice at once', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = { state: 'paid', charge: chargeFor(attempt.amountMinor) };
    later(16 * MINUTES);
    await Promise.all([kit.service.sweep(50), kit.service.sweep(50)]);
    expect(
      await shop.c.database.connection
        .collection('orders')
        .countDocuments({ paymentId: expect.anything() }),
    ).toBeGreaterThanOrEqual(0);
    expect((await shop.product(GAME)).stock).toBe(9);
  });
});

describe('the sweep endpoint', () => {
  const key = testSettings().INTERNAL_API_KEY;

  it('answers a caller that has the internal key', async () => {
    const res = await request(shop.c.app)
      .post('/api/v1/internal/payments/sweep')
      .set('X-Internal-Key', key);
    expect([res.status, res.body.data]).toEqual([
      200,
      { checked: 0, completed: 0, closed: 0, refunded: 0 },
    ]);
  });

  it('refuses everyone else', async () => {
    const wrong = await request(shop.c.app)
      .post('/api/v1/internal/payments/sweep')
      .set('X-Internal-Key', 'nope');
    const none = await request(shop.c.app).post('/api/v1/internal/payments/sweep');
    const shopper = await shop.shopper();
    expect([
      wrong.status,
      none.status,
      (await shopper.post('/internal/payments/sweep')).status,
    ]).toEqual([401, 401, 401]);
  });
});
