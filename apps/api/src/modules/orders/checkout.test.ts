import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());

const stockOf = async (slug: string) => (await shop.product(slug)).stock;

/** A signed-in shopper with a saved address and one game in the cart. */
async function buyerWith(slug: string, quantity = 1) {
  const buyer = await shop.shopper();
  const game = await shop.product(slug);
  await buyer.put(`/cart/items/${game.id}`, { quantity });
  const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id as string;
  return { buyer, game, addressId };
}

const pay = (
  buyer: Shopper,
  addressId: string,
  extra: { simulate?: string; key?: string; provider?: string } = {},
) =>
  buyer.placeOrder({
    addressId,
    idempotencyKey: extra.key ?? randomUUID(),
    payment: { provider: extra.provider ?? 'fake', simulate: extra.simulate ?? 'success' },
  });

const orderCount = async () =>
  await shop.c.database.connection.collection('orders').countDocuments();

describe('checkout success', () => {
  it('makes an order priced by the server, lowers stock, empties the bought lines and copies the address', async () => {
    const before = await stockOf('jenga-classic');
    const { buyer, game, addressId } = await buyerWith('jenga-classic', 2);
    const res = await buyer.placeOrder({
      addressId,
      idempotencyKey: randomUUID(),
      payment: { provider: 'fake' },
      totalMinor: 1, // sent by a cheating browser: must be ignored
      items: [{ productId: game.id, priceMinor: 1, quantity: 99 }],
    });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('completed');
    const { order } = res.body.data;
    expect(order).toMatchObject({
      status: 'placed',
      // Two board games: the bundle deal takes 10% off, and the order keeps that as a copy.
      subtotalMinor: game.priceMinor * 2,
      discountMinor: (game.priceMinor * 2) / 10,
      totalMinor: game.priceMinor * 2 - (game.priceMinor * 2) / 10,
      currency: 'INR',
      address: { ...ADDRESS, phone: '+919876543210', country: 'IN' },
    });
    expect(order.orderNumber).toMatch(/^PP-\d{6}$/);
    expect(order.items).toEqual([
      expect.objectContaining({
        name: game.name,
        priceMinor: game.priceMinor,
        quantity: 2,
        lineTotalMinor: game.priceMinor * 2,
        slug: 'jenga-classic',
      }),
    ]);
    expect(order.statusHistory).toEqual([{ status: 'placed', at: expect.any(String) }]);
    expect(await stockOf('jenga-classic')).toBe(before - 2);
    expect((await buyer.get('/cart')).body.data.items).toEqual([]);
  });

  it('keeps the prices and address on the order when the shop and the shopper change them later', async () => {
    const { buyer, game, addressId } = await buyerWith('monopoly');
    const { order } = (await pay(buyer, addressId)).body.data;
    await shop.setPrice('monopoly', game.priceMinor + 9900);
    await buyer.patch(`/addresses/${addressId}`, { city: 'Delhi' });
    const seen = (await buyer.get(`/orders/${order.id}`)).body.data;
    expect(seen.items[0].priceMinor).toBe(game.priceMinor);
    expect(seen.totalMinor).toBe(game.priceMinor);
    expect(seen.address.city).toBe('Pune');
  });

  it("lists the shopper's own orders newest first with pages, and shows no one else's", async () => {
    const { buyer, addressId } = await buyerWith('dig-up');
    const first = (await pay(buyer, addressId)).body.data.order;
    const game = await shop.product('ballaroo');
    await buyer.put(`/cart/items/${game.id}`, { quantity: 1 });
    const second = (await pay(buyer, addressId)).body.data.order;
    const list = await buyer.get('/orders?pageSize=1');
    expect(list.body.meta).toEqual({ total: 2, page: 1, pageCount: 2 });
    expect(list.body.data).toEqual([
      {
        id: second.id,
        orderNumber: second.orderNumber,
        createdAt: expect.any(String),
        totalMinor: second.totalMinor,
        currency: 'INR',
        status: 'placed',
      },
    ]);
    expect((await buyer.get('/orders?pageSize=1&page=2')).body.data[0].id).toBe(first.id);
    expect((await (await shop.shopper()).get('/orders')).body.data).toEqual([]);
  });

  it('gives each order its own number', async () => {
    const a = await buyerWith('full-plate');
    const b = await buyerWith('full-plate');
    const one = (await pay(a.buyer, a.addressId)).body.data.order.orderNumber;
    const two = (await pay(b.buyer, b.addressId)).body.data.order.orderNumber;
    expect(one).not.toBe(two);
  });
});

describe('checkout refusals', () => {
  it("refuses an empty cart, another person's address and an unknown way to pay", async () => {
    const buyer = await shop.shopper();
    const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id;
    const empty = await pay(buyer, addressId);
    expect(empty.status).toBe(400);
    const game = await shop.product('full-plate');
    await buyer.put(`/cart/items/${game.id}`, { quantity: 1 });
    const other = await shop.shopper();
    const strangers = (await other.post('/addresses', ADDRESS)).body.data.id;
    const wrongAddress = await pay(buyer, strangers);
    expect(wrongAddress.status).toBe(400);
    expect(wrongAddress.body.error.fields.addressId).toBeTruthy();
    const wrongWay = await pay(buyer, addressId, { provider: 'nope' });
    expect(wrongWay.status).toBe(400);
    expect(wrongWay.body.error.fields.payment).toBeTruthy();
  });

  it('blocks a changed price with CART_CHANGED until the shopper accepts it, and a gone game with PRODUCT_UNAVAILABLE', async () => {
    const { buyer, game, addressId } = await buyerWith('dino-floor-puzzle');
    await shop.setPrice('dino-floor-puzzle', game.priceMinor + 100);
    const changed = await pay(buyer, addressId);
    expect([changed.status, changed.body.error.code]).toEqual([409, 'CART_CHANGED']);
    await buyer.put(`/cart/items/${game.id}`, { quantity: 1 });
    await shop.setStock('dino-floor-puzzle', 0);
    const gone = await pay(buyer, addressId);
    expect([gone.status, gone.body.error.code]).toEqual([409, 'PRODUCT_UNAVAILABLE']);
    await shop.setStock('dino-floor-puzzle', 5);
    const few = await buyer.put(`/cart/items/${game.id}`, { quantity: 3 });
    expect(few.status).toBe(200);
    await shop.setStock('dino-floor-puzzle', 2);
    const short = await pay(buyer, addressId);
    expect([short.status, short.body.error.code]).toEqual([409, 'OUT_OF_STOCK']);
  });

  it('needs a signed-in person and limits orders to 10 a minute', async () => {
    const { default: request } = await import('supertest');
    expect((await request(shop.c.app).get('/api/v1/payment-providers')).status).toBe(401);
    const buyer = await shop.shopper();
    const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id;
    for (let n = 0; n < 10; n++) expect((await pay(buyer, addressId)).status).toBe(400);
    const limited = await pay(buyer, addressId);
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
  });

  it('lists the payment providers that fit the country and money', async () => {
    const buyer = await shop.shopper();
    expect((await buyer.get('/payment-providers')).body.data).toEqual([
      { id: 'fake', label: 'Test payment', mode: 'demo' },
    ]);
  });
});

describe('payment failure (CHK-1)', () => {
  it('makes no order, changes no stock, keeps the cart, and a new key can try again', async () => {
    const before = await stockOf('ballaroo');
    const orders = await orderCount();
    const { buyer, addressId } = await buyerWith('ballaroo');
    const failed = await pay(buyer, addressId, { simulate: 'failure' });
    expect(failed.status).toBe(409);
    expect(failed.body.error.code).toBe('PAYMENT_FAILED');
    expect(await stockOf('ballaroo')).toBe(before);
    expect(await orderCount()).toBe(orders);
    expect((await buyer.get('/cart')).body.data.items).toHaveLength(1);
    const again = await pay(buyer, addressId);
    expect(again.status).toBe(201);
    expect(await stockOf('ballaroo')).toBe(before - 1);
  });

  it('answers the same failure when the failed key is sent again, and does not charge twice', async () => {
    const { buyer, addressId } = await buyerWith('full-plate');
    const key = randomUUID();
    const first = await pay(buyer, addressId, { simulate: 'failure', key });
    const again = await pay(buyer, addressId, { simulate: 'success', key });
    expect([first.status, again.status]).toEqual([409, 409]);
    expect(again.body.error.code).toBe('PAYMENT_FAILED');
  });
});

describe('double submit (CHK-2)', () => {
  it('returns the first order when the same key is sent again', async () => {
    const before = await stockOf('jenga-classic');
    const { buyer, addressId } = await buyerWith('jenga-classic');
    const key = randomUUID();
    const first = await pay(buyer, addressId, { key });
    const second = await pay(buyer, addressId, { key });
    expect([first.status, second.status]).toEqual([201, 200]);
    expect(second.body.data.order.id).toBe(first.body.data.order.id);
    expect(await stockOf('jenga-classic')).toBe(before - 1);
  });

  it('makes one order when two requests with one key arrive together', async () => {
    const before = await stockOf('jenga-classic');
    const orders = await orderCount();
    const { buyer, addressId } = await buyerWith('jenga-classic');
    const key = randomUUID();
    const results = await Promise.all([
      pay(buyer, addressId, { key }),
      pay(buyer, addressId, { key }),
    ]);
    expect(results.every((r) => [200, 201, 202].includes(r.status))).toBe(true);
    expect(await orderCount()).toBe(orders + 1);
    expect(await stockOf('jenga-classic')).toBe(before - 1);
  });
});
