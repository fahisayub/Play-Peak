import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startShop, type Shop } from '../../../test/shop-fixture';
import { createMongoPaymentRepository, type NewPayment, type PaymentRepository } from '../payments';

/** The states a payment may move through, and what it remembers on the way (spec 007, RZP-10). */
let shop: Shop;
let payments: PaymentRepository;
beforeAll(async () => {
  shop = await startShop();
  payments = createMongoPaymentRepository(shop.c.database.connection);
}, 60_000);
afterAll(() => shop.close());

const newPayment = (): NewPayment => ({
  userId: new Types.ObjectId().toString(),
  provider: 'fake',
  amountMinor: 69900,
  subtotalMinor: 69900,
  discountMinor: 0,
  deals: [],
  giftWrap: null,
  currency: 'INR',
  items: [
    {
      productId: new Types.ObjectId().toString(),
      sku: 'X-1',
      name: 'River Race',
      priceMinor: 69900,
      quantity: 1,
      discountMinor: 0,
    },
  ],
  address: {
    name: 'Asha Rao',
    phone: '9876543210',
    line: '12 Lake Road',
    city: 'Pune',
    state: 'Maharashtra',
    pin: '411001',
    country: 'IN',
  },
  idempotencyKey: randomUUID(),
});

const open = () => shop.c.database.runInTransaction((tx) => payments.create(newPayment(), tx));
const charge = () => ({
  providerPaymentRef: `pay_${randomUUID()}`,
  method: 'upi' as const,
  amountMinor: 69900,
  currency: 'INR',
});
const complete = (id: string, paid = charge()) =>
  shop.c.database.runInTransaction((tx) => payments.claimCompleted(id, paid, tx));
const events = async (id: string) =>
  (await payments.findById(id))?.history.map((entry) => entry.event);

describe('payment states', () => {
  it('starts pending with "started" as the first thing on its timeline', async () => {
    const payment = await open();
    expect(payment.status).toBe('pending');
    expect(await events(payment.id)).toEqual(['started']);
  });

  it('remembers the charge and the method when it is paid', async () => {
    const { id } = await open();
    const paid = charge();
    expect(await complete(id, paid)).toMatchObject({
      status: 'completed',
      providerPaymentRef: paid.providerPaymentRef,
      method: 'upi',
    });
    expect(await events(id)).toEqual(['started', 'paid']);
    expect(await payments.findByProviderPaymentRef('fake', paid.providerPaymentRef)).toMatchObject({
      id,
    });
  });

  it('owes a cancelled order its money back, and remembers who asked and why', async () => {
    const { id } = await open();
    await complete(id);
    const by = new Types.ObjectId().toString();
    expect(await payments.markRefundDue(id, { reason: 'cancelled', by, note: 'Damaged box' })).toBe(
      true,
    );
    const record = await payments.findById(id);
    expect(record).toMatchObject({ status: 'refund_pending', refundReason: 'cancelled' });
    expect(record?.history.at(-1)).toMatchObject({ event: 'refund_due', by, note: 'Damaged box' });
  });

  it('owes money that arrived after the payment was closed, and keeps the charge to refund', async () => {
    const { id } = await open();
    expect(await payments.markFailed(id, 'Replaced by a newer checkout.')).toBe(true);
    const paid = charge();
    expect(await payments.markRefundDue(id, { reason: 'late_payment', charge: paid })).toBe(true);
    expect(await payments.findById(id)).toMatchObject({
      status: 'refund_pending',
      providerPaymentRef: paid.providerPaymentRef,
    });
    expect(await events(id)).toEqual(['started', 'failed', 'refund_due']);
  });

  it('records when the money went back, with the provider’s refund id', async () => {
    const { id } = await open();
    await payments.markRefundDue(id, { reason: 'stock' });
    expect(await payments.markRefunded(id, 'rfnd_1')).toBe(true);
    const record = await payments.findById(id);
    expect(record).toMatchObject({ status: 'refunded', refundRef: 'rfnd_1' });
    expect(record?.refundedAt).toBeInstanceOf(Date);
  });
});

describe('moves that are not allowed', () => {
  it('does not owe a cancellation refund on a payment that was never paid', async () => {
    const { id } = await open();
    expect(await payments.markRefundDue(id, { reason: 'cancelled' })).toBe(false);
  });

  it('does not call a paid payment late, or fail it afterwards', async () => {
    const { id } = await open();
    await complete(id);
    expect(await payments.markRefundDue(id, { reason: 'late_payment' })).toBe(false);
    expect(await payments.markFailed(id, 'Too late to say so.')).toBe(false);
  });

  it('does not mark refunded what was never owed, or twice', async () => {
    const { id } = await open();
    expect(await payments.markRefunded(id)).toBe(false);
    await payments.markRefundDue(id, { reason: 'stock' });
    expect(await payments.markRefunded(id)).toBe(true);
    expect(await payments.markRefunded(id)).toBe(false);
    expect(await events(id)).toEqual(['started', 'refund_due', 'refunded']);
  });
});

describe('asking the provider', () => {
  it('lets one caller ask and makes the next wait for the gap to pass', async () => {
    const { id } = await open();
    const now = new Date();
    expect(await payments.claimCheck(id, now, 10_000)).toBe(true);
    expect(await payments.claimCheck(id, new Date(now.getTime() + 5_000), 10_000)).toBe(false);
    expect(await payments.claimCheck(id, new Date(now.getTime() + 11_000), 10_000)).toBe(true);
  });

  it('never asks about a payment that is no longer waiting', async () => {
    const { id } = await open();
    await complete(id);
    expect(await payments.claimCheck(id, new Date(), 10_000)).toBe(false);
  });
});
