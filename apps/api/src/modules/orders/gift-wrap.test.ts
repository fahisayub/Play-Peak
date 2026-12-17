import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());

const WRAP = 4_900;

async function buyerWith(...slugs: string[]) {
  const buyer = await shop.shopper();
  for (const slug of slugs)
    await buyer.put(`/cart/items/${(await shop.product(slug)).id}`, { quantity: 1 });
  return buyer;
}

const totalOf = async (buyer: Shopper) => (await buyer.get('/cart')).body.data.totalMinor as number;

async function order(buyer: Shopper, extra: object = {}) {
  const address = (await buyer.post('/addresses', ADDRESS)).body.data.id as string;
  return buyer.placeOrder({
    addressId: address,
    idempotencyKey: randomUUID(),
    payment: { provider: 'fake' },
    ...extra,
  });
}

const paymentOf = (buyer: Shopper) =>
  shop.c.database.connection
    .collection('payments')
    .findOne({ userId: new Types.ObjectId(buyer.id) });

describe('gift wrap is priced by the server (GIFT-1 to GIFT-6)', () => {
  it('adds ₹49 once, keeps the style and message, and charges the sum', async () => {
    const buyer = await buyerWith('dig-up');
    const cart = await totalOf(buyer);
    const res = await order(buyer, {
      expectedTotalMinor: cart + WRAP,
      gift: { style: 'peak', message: '  Happy birthday,\nAarav!  ' },
    });
    expect(res.status).toBe(201);
    expect(res.body.data.order).toMatchObject({
      subtotalMinor: 49_900,
      discountMinor: 0,
      totalMinor: 49_900 + WRAP,
      giftWrap: {
        style: 'peak',
        label: 'Mountain Peak',
        priceMinor: WRAP,
        message: 'Happy birthday, Aarav!',
      },
    });
    expect(await paymentOf(buyer)).toMatchObject({
      amountMinor: 49_900 + WRAP,
      giftWrap: { style: 'peak', priceMinor: WRAP, message: 'Happy birthday, Aarav!' },
    });
  });

  it('adds nothing and keeps no wrap when none is chosen', async () => {
    const buyer = await buyerWith('dig-up');
    const res = await order(buyer);
    expect(res.status).toBe(201);
    expect(res.body.data.order).toMatchObject({ totalMinor: 49_900, giftWrap: null });
    const payment = await paymentOf(buyer);
    expect(payment?.giftWrap).toBeUndefined();
    expect(payment?.amountMinor).toBe(49_900);
  });

  it('keeps a wrap with no message, and the message as null', async () => {
    const buyer = await buyerWith('dig-up');
    const res = await order(buyer, {
      expectedTotalMinor: 49_900 + WRAP,
      gift: { style: 'kraft', message: '   ' },
    });
    expect(res.body.data.order.giftWrap).toEqual({
      style: 'kraft',
      label: 'Classic Kraft',
      priceMinor: WRAP,
      message: null,
    });
  });

  it('adds the wrap to a deal total, and the deal stays on board games only', async () => {
    const buyer = await buyerWith('monopoly', 'dig-up');
    const res = await order(buyer, {
      expectedTotalMinor: 161_820 + WRAP,
      gift: { style: 'party' },
    });
    expect(res.body.data.order).toMatchObject({
      subtotalMinor: 179_800,
      discountMinor: 17_980,
      totalMinor: 161_820 + WRAP,
      giftWrap: { style: 'party', priceMinor: WRAP },
    });
  });

  it('is read the same on the order page and by the team', async () => {
    const buyer = await buyerWith('dig-up');
    const placed = await order(buyer, {
      expectedTotalMinor: 49_900 + WRAP,
      gift: { style: 'kraft', message: 'Enjoy <b>the</b> game' },
    });
    const id = placed.body.data.order.id as string;
    const mine = (await buyer.get(`/orders/${id}`)).body.data;
    expect(mine.giftWrap).toMatchObject({ style: 'kraft', message: 'Enjoy <b>the</b> game' });
    const admin = await shop.admin();
    const theirs = (await admin.get(`/admin/orders/${id}`)).body.data;
    expect(theirs.giftWrap).toMatchObject({ label: 'Classic Kraft', priceMinor: WRAP });
    expect(theirs.totalMinor).toBe(49_900 + WRAP);
  });

  it('gives a repeated key the first answer, wrap included', async () => {
    const buyer = await buyerWith('dig-up');
    const address = (await buyer.post('/addresses', ADDRESS)).body.data.id as string;
    const body = {
      addressId: address,
      idempotencyKey: randomUUID(),
      payment: { provider: 'fake' },
      expectedTotalMinor: 49_900 + WRAP,
      gift: { style: 'peak' },
    };
    const first = await buyer.placeOrder(body);
    const again = await buyer.placeOrder(body);
    expect(again.body.data.order.id).toBe(first.body.data.order.id);
    expect(again.body.data.order.giftWrap).toMatchObject({ style: 'peak' });
  });

  it('reads an order made before gift wrap as having none', async () => {
    const buyer = await shop.shopper();
    const game = await shop.product('dig-up');
    const { insertedId } = await shop.c.database.connection.collection('orders').insertOne({
      orderNumber: 'PP-000002-OLD',
      userId: new Types.ObjectId(buyer.id),
      items: [
        {
          productId: new Types.ObjectId(game.id),
          sku: 'old',
          name: game.name,
          priceMinor: 49_900,
          quantity: 1,
        },
      ],
      totalMinor: 49_900,
      currency: 'INR',
      address: { ...ADDRESS, country: 'IN' },
      status: 'placed',
      statusHistory: [{ status: 'placed', at: new Date() }],
      paymentId: new Types.ObjectId(),
      paymentResult: { provider: 'fake', outcome: 'completed' },
      idempotencyKey: randomUUID(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const old = (await buyer.get(`/orders/${insertedId}`)).body.data;
    expect(old).toMatchObject({ totalMinor: 49_900, giftWrap: null });
  });
});

describe('what is charged is what was shown (GIFT-5)', () => {
  const noTrace = async (buyer: Shopper) => {
    expect(await paymentOf(buyer)).toBeNull();
  };

  it('refuses a wrap the screen did not add to the total, and creates nothing', async () => {
    const buyer = await buyerWith('dig-up');
    const res = await order(buyer, { gift: { style: 'kraft' } });
    expect([res.status, res.body.error.code]).toEqual([409, 'CART_CHANGED']);
    await noTrace(buyer);
  });

  it('refuses a total with the wrap added when no wrap was asked for', async () => {
    const buyer = await buyerWith('dig-up');
    const res = await order(buyer, { expectedTotalMinor: 49_900 + WRAP });
    expect([res.status, res.body.error.code]).toEqual([409, 'CART_CHANGED']);
    await noTrace(buyer);
  });

  it('ignores a price sent for the wrap', async () => {
    const buyer = await buyerWith('dig-up');
    const res = await order(buyer, {
      expectedTotalMinor: 49_900 + WRAP,
      gift: { style: 'kraft', priceMinor: 1 },
      giftWrapMinor: 1,
    });
    expect(res.body.data.order.totalMinor).toBe(49_900 + WRAP);
  });
});

describe('the message and style are checked (GIFT-2, GIFT-3)', () => {
  it.each([
    ['an unknown style', { style: 'gold' }],
    ['no style', { message: 'Hi' }],
    ['a message of 151 characters', { style: 'kraft', message: 'a'.repeat(151) }],
    ['a message that is not text', { style: 'kraft', message: 7 }],
    ['a huge message', { style: 'kraft', message: 'a'.repeat(5_000) }],
  ])('refuses %s', async (_name, gift) => {
    const buyer = await buyerWith('dig-up');
    const res = await order(buyer, { expectedTotalMinor: 49_900 + WRAP, gift });
    expect([res.status, res.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
    expect(await paymentOf(buyer)).toBeNull();
  });

  it('takes exactly 150 characters, counting an emoji as one', async () => {
    const buyer = await buyerWith('dig-up');
    const res = await order(buyer, {
      expectedTotalMinor: 49_900 + WRAP,
      gift: { style: 'kraft', message: '🎉'.repeat(150) },
    });
    expect(res.status).toBe(201);
    expect(Array.from(res.body.data.order.giftWrap.message)).toHaveLength(150);
  });
});
