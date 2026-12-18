import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startShop, type Shop } from '../../../test/shop-fixture';
import {
  chargeFor,
  pressPay,
  pressPayAs,
  scriptedCheckout,
  type Attempt,
  type Scripted,
} from '../../../test/scripted-checkout';

/** How a payment with a real gateway finishes, however the shopper's browser behaves (spec 007, RZP-5 to RZP-9). */
let shop: Shop;
let kit: Scripted;
const clock = { now: new Date() };
const GAME = 'catan';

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

const paid = (attempt: Attempt) => ({
  state: 'paid' as const,
  charge: chargeFor(attempt.amountMinor),
});
const stored = (attempt: Attempt) => kit.deps.payments.findById(attempt.paymentId);
const confirm = (attempt: Attempt, signature = 'good') =>
  kit.service.confirm(attempt.buyer.id, attempt.paymentId, { signature });

describe('the browser comes back from the window', () => {
  it('makes the order once the gateway itself says the money was taken', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = paid(attempt);
    expect(await confirm(attempt)).toMatchObject({
      status: 'completed',
      orderId: expect.any(String),
    });
    expect(await stored(attempt)).toMatchObject({ status: 'completed', method: 'upi' });
    expect((await shop.product(GAME)).stock).toBe(9);
  });

  it('makes nothing when the gateway says it is not paid, whatever the browser says', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    expect(await confirm(attempt)).toEqual({ status: 'pending' });
    expect((await shop.product(GAME)).stock).toBe(10);
  });

  it('refuses proof that does not belong to the payment, and reports it', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = paid(attempt);
    await expect(confirm(attempt, 'forged')).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect((await stored(attempt))?.status).toBe('pending');
    expect(kit.script.reports).toHaveLength(1);
  });

  it('answers pending when the gateway cannot be reached, so a later check can finish it', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = new Error('timeout');
    expect(await confirm(attempt)).toEqual({ status: 'pending' });
  });

  it('does not let one shopper confirm another’s payment', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    const stranger = await shop.shopper();
    await expect(
      kit.service.confirm(stranger.id, attempt.paymentId, { signature: 'good' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('makes no order for a charge of a different amount', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = { state: 'paid', charge: chargeFor(100) };
    expect(await confirm(attempt)).toEqual({ status: 'pending' });
    expect(kit.script.reports[0]).toContain('different amount');
  });
});

describe('the shopper pays and closes the tab', () => {
  it('is finished by the next read of the payment', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = paid(attempt);
    expect(await kit.service.paymentStatus(attempt.buyer.id, attempt.paymentId)).toMatchObject({
      status: 'completed',
    });
  });

  it('asks the gateway at most once in ten seconds, however often the screen asks us', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    const read = () => kit.service.paymentStatus(attempt.buyer.id, attempt.paymentId);
    await read();
    await read();
    expect(kit.script.checks).toHaveLength(1);
    clock.now = new Date(clock.now.getTime() + 11_000);
    await read();
    expect(kit.script.checks).toHaveLength(2);
  });

  it('still answers the read when the gateway cannot be reached', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = new Error('timeout');
    expect(await kit.service.paymentStatus(attempt.buyer.id, attempt.paymentId)).toEqual({
      status: 'pending',
    });
  });
});

describe('pressing Pay again with the window closed', () => {
  it('reopens the same gateway order instead of making another', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    expect(await kit.service.place(attempt.buyer, attempt.body)).toEqual({
      status: 'requires_action',
      paymentId: attempt.paymentId,
      provider: 'scripted',
      clientData: { orderId: `order_${attempt.paymentId}` },
    });
  });

  it('gives the order instead of a window when it turns out to have been paid', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    kit.script.check = paid(attempt);
    expect(await kit.service.place(attempt.buyer, attempt.body)).toMatchObject({
      status: 'completed',
    });
  });

  it('will not reopen if the hold ran out and someone else is now paying for the last one', async () => {
    await shop.setStock(GAME, 1);
    const attempt = await pressPay(shop, kit, GAME);
    await shop.c.database.connection.collection('products').updateMany({}, { $set: { holds: [] } });
    await pressPay(shop, kit, GAME);
    await expect(kit.service.place(attempt.buyer, attempt.body)).rejects.toMatchObject({
      code: 'STOCK_RESERVED',
    });
  });
});

describe('a gateway that cannot be reached when starting', () => {
  it('fails the payment, lets go of the game and says so in our words', async () => {
    kit.script.create = new Error('ECONNRESET secret detail');
    await expect(pressPay(shop, kit, GAME)).rejects.toMatchObject({
      code: 'PAYMENT_FAILED',
      message: 'We could not reach the payment service. Please try again.',
    });
    const payments = shop.c.database.connection.collection('payments');
    expect(await payments.countDocuments({ status: 'failed' })).toBe(1);
    expect(
      (await shop.c.database.connection.collection('products').findOne({ slug: GAME }))?.holds,
    ).toEqual([]);
  });
});

describe('one open payment per shopper', () => {
  it('closes an unpaid older checkout when a new one starts', async () => {
    const first = await pressPay(shop, kit, GAME);
    const second = await pressPayAs(shop, kit, { buyer: first.buyer, slug: GAME });
    expect(await stored(first)).toMatchObject({
      status: 'failed',
      failureReason: 'Replaced by a newer checkout.',
    });
    expect((await stored(second))?.status).toBe('pending');
  });

  it('gives the older order instead of a second window when the older one was in fact paid', async () => {
    const first = await pressPay(shop, kit, GAME);
    kit.script.check = paid(first);
    const answer = await kit.service.place(first.buyer, {
      ...first.body,
      idempotencyKey: randomUUID(),
    });
    expect(answer).toMatchObject({ status: 'completed' });
    expect((await stored(first))?.status).toBe('completed');
    expect(await shop.c.database.connection.collection('payments').countDocuments()).toBe(1);
  });

  it('starts nothing new while it cannot tell whether the older one was paid', async () => {
    const first = await pressPay(shop, kit, GAME);
    kit.script.check = new Error('timeout');
    await expect(
      kit.service.place(first.buyer, { ...first.body, idempotencyKey: randomUUID() }),
    ).rejects.toMatchObject({ code: 'PAYMENT_FAILED' });
    expect((await stored(first))?.status).toBe('pending');
  });

  it('is a rule of the database, not only of the code', async () => {
    const first = await pressPay(shop, kit, GAME);
    const record = await stored(first);
    if (!record) throw new Error('missing');
    await expect(
      shop.c.database.runInTransaction((tx) =>
        kit.deps.payments.create({ ...record, idempotencyKey: randomUUID() }, tx),
      ),
    ).rejects.toThrow();
  });

  it('tells the shopper about the payment that is still open', async () => {
    const attempt = await pressPay(shop, kit, GAME);
    expect(await kit.service.openPayment(attempt.buyer.id)).toEqual({
      paymentId: attempt.paymentId,
      createdAt: expect.any(String),
    });
    kit.script.check = paid(attempt);
    await confirm(attempt);
    expect(await kit.service.openPayment(attempt.buyer.id)).toBeNull();
  });
});

describe('money that arrives after we closed the payment', () => {
  async function replaced() {
    const first = await pressPay(shop, kit, GAME);
    await pressPayAs(shop, kit, { buyer: first.buyer, slug: GAME });
    return first;
  }

  it('is sent back, and no order is made', async () => {
    const first = await replaced();
    kit.script.check = paid(first);
    expect(await confirm(first)).toEqual({ status: 'refunded' });
    expect(kit.script.refunds).toEqual([
      expect.objectContaining({ idempotencyKey: first.paymentId, amountMinor: first.amountMinor }),
    ]);
    expect(
      await shop.c.database.connection
        .collection('orders')
        .countDocuments({ paymentId: first.paymentId }),
    ).toBe(0);
  });

  it('is asked about without taking money the bank has only set aside', async () => {
    const first = await replaced();
    kit.script.checks = [];
    await confirm(first);
    expect(kit.script.checks).toEqual([
      { providerRef: `order_${first.paymentId}`, capture: false },
    ]);
  });

  it('is sent back when a webhook is what brings the news', async () => {
    const first = await replaced();
    kit.script.event = {
      kind: 'paid',
      eventId: randomUUID(),
      providerRef: `order_${first.paymentId}`,
      charge: chargeFor(first.amountMinor),
    };
    await kit.service.webhook('scripted', Buffer.from('{}'), {});
    expect(await stored(first)).toMatchObject({ status: 'refunded', refundReason: 'late_payment' });
  });
});
