import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());

const stockOf = async (slug: string) => (await shop.product(slug)).stock;
const orderCount = () => shop.c.database.connection.collection('orders').countDocuments();

async function buyerWith(slug: string, quantity = 1) {
  const buyer = await shop.shopper();
  const game = await shop.product(slug);
  await buyer.put(`/cart/items/${game.id}`, { quantity });
  const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id as string;
  return { buyer, game, addressId };
}

const payDelayed = (buyer: Shopper, addressId: string, key = randomUUID()) =>
  buyer.placeOrder({
    addressId,
    idempotencyKey: key,
    payment: { provider: 'fake', simulate: 'delayed' },
  });

const event = (providerRef: string, extra: object = {}) => ({
  eventId: randomUUID(),
  providerRef,
  outcome: 'completed',
  ...extra,
});

describe('a payment that needs a further step', () => {
  it('waits as pending, answers "processing" to the same key, and becomes an order when the provider confirms', async () => {
    const before = await stockOf('dig-up');
    const { buyer, addressId } = await buyerWith('dig-up');
    const key = randomUUID();
    const first = await payDelayed(buyer, addressId, key);
    expect(first.status).toBe(202);
    expect(first.body.data).toMatchObject({
      status: 'requires_action',
      provider: 'fake',
      clientData: { simulate: 'delayed' },
    });
    const { paymentId } = first.body.data;

    const again = await payDelayed(buyer, addressId, key);
    // The fake provider can reopen its waiting step, so the same key gets the same window again.
    expect([again.status, again.body.data]).toEqual([
      202,
      {
        status: 'requires_action',
        paymentId,
        provider: 'fake',
        clientData: { simulate: 'delayed' },
      },
    ]);
    expect((await buyer.get(`/payments/${paymentId}`)).body.data).toEqual({ status: 'pending' });
    expect(await stockOf('dig-up')).toBe(before);
    expect((await buyer.get('/cart')).body.data.items).toHaveLength(1);

    const confirmed = await shop.webhook(event(`fake_${paymentId}`));
    expect(confirmed.status).toBe(200);
    const status = (await buyer.get(`/payments/${paymentId}`)).body.data;
    expect(status).toMatchObject({ status: 'completed', orderId: expect.any(String) });
    expect(await stockOf('dig-up')).toBe(before - 1);
    expect((await buyer.get('/cart')).body.data.items).toEqual([]);
    const final = await payDelayed(buyer, addressId, key);
    expect([final.status, final.body.data.order.id]).toEqual([200, status.orderId]);
  });

  it('treats a repeated event, or a repeated confirmation under a new event id, as already done', async () => {
    const { buyer, addressId } = await buyerWith('dig-up');
    const { paymentId } = (await payDelayed(buyer, addressId)).body.data;
    const sameEvent = event(`fake_${paymentId}`);
    const orders = await orderCount();
    const stock = await stockOf('dig-up');
    expect((await shop.webhook(sameEvent)).status).toBe(200);
    expect((await shop.webhook(sameEvent)).status).toBe(200);
    expect((await shop.webhook(event(`fake_${paymentId}`))).status).toBe(200);
    expect(await orderCount()).toBe(orders + 1);
    expect(await stockOf('dig-up')).toBe(stock - 1);
  });

  it('marks the payment failed when the provider says so, keeps the cart and makes no order', async () => {
    const { buyer, addressId } = await buyerWith('full-plate');
    const { paymentId } = (await payDelayed(buyer, addressId)).body.data;
    const orders = await orderCount();
    expect(
      (await shop.webhook(event(`fake_${paymentId}`, { outcome: 'failed', reason: 'Declined.' })))
        .status,
    ).toBe(200);
    expect((await buyer.get(`/payments/${paymentId}`)).body.data).toEqual({ status: 'failed' });
    expect(await orderCount()).toBe(orders);
    expect((await buyer.get('/cart')).body.data.items).toHaveLength(1);
  });

  it('shows a payment only to its owner', async () => {
    const { buyer, addressId } = await buyerWith('full-plate');
    const { paymentId } = (await payDelayed(buyer, addressId)).body.data;
    const stranger = await shop.shopper();
    expect((await stranger.get(`/payments/${paymentId}`)).status).toBe(404);
    expect((await buyer.get('/payments/not-an-id')).status).toBe(400);
  });
});

describe('webhook safety', () => {
  it('refuses a wrong or changed signature, an unknown provider, and answers 200 to events it ignores', async () => {
    const body = event('fake_whatever');
    expect((await shop.webhook(body, 'ab12')).status).toBe(400);
    const { default: request } = await import('supertest');
    expect((await request(shop.c.app).post('/api/v1/payments/webhooks/nope').send({})).status).toBe(
      404,
    );
    expect((await shop.webhook({ nothing: 'useful' })).status).toBe(200);
  });

  it('asks the provider to try again for a payment it does not know yet', async () => {
    const res = await shop.webhook(event('fake_000000000000000000000000'));
    expect(res.status).toBe(500);
  });

  it("is not caught by the browser origin check, which only guards the shop's own pages", async () => {
    const res = await shop.webhook({ nothing: 'useful' });
    expect(res.status).toBe(200);
  });
});

describe('the last item (CHK-2 and the concurrency test)', () => {
  it('lets exactly one of two buyers who both paid get the order, and refunds the other', async () => {
    await shop.setStock('catan', 1);
    const a = await buyerWith('catan');
    const b = await buyerWith('catan');
    // Both can only get this far if the first one's 15 minute reservation ran out while they were paying.
    const paymentA = (await payDelayed(a.buyer, a.addressId)).body.data.paymentId;
    await shop.c.database.connection.collection('products').updateMany({}, { $set: { holds: [] } });
    const paymentB = (await payDelayed(b.buyer, b.addressId)).body.data.paymentId;
    const orders = await orderCount();
    const results = await Promise.all([
      shop.webhook(event(`fake_${paymentA}`)),
      shop.webhook(event(`fake_${paymentB}`)),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(await orderCount()).toBe(orders + 1);
    expect(await stockOf('catan')).toBe(0);
    const statuses = [
      (await a.buyer.get(`/payments/${paymentA}`)).body.data.status,
      (await b.buyer.get(`/payments/${paymentB}`)).body.data.status,
    ].sort();
    expect(statuses).toEqual(['completed', 'refunded']);
  });

  it('gives exactly one order to two shoppers who check out at the same moment', async () => {
    await shop.setStock('lego-comic-and-game-store', 1);
    const a = await buyerWith('lego-comic-and-game-store');
    const b = await buyerWith('lego-comic-and-game-store');
    const orders = await orderCount();
    const pay = (who: typeof a) =>
      who.buyer.placeOrder({
        addressId: who.addressId,
        idempotencyKey: randomUUID(),
        payment: { provider: 'fake' },
      });
    const results = await Promise.all([pay(a), pay(b)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(['OUT_OF_STOCK', 'PRODUCT_UNAVAILABLE', 'STOCK_RESERVED']).toContain(
      results.find((r) => r.status === 409)?.body.error.code,
    );
    expect(await orderCount()).toBe(orders + 1);
    expect(await stockOf('lego-comic-and-game-store')).toBe(0);
  });

  it('refunds and answers OUT_OF_STOCK when the stock ran out between the cart check and the payment', async () => {
    await shop.setStock('microscope', 1);
    const a = await buyerWith('microscope');
    const { paymentId } = (await payDelayed(a.buyer, a.addressId)).body.data;
    await shop.setStock('microscope', 0);
    const orders = await orderCount();
    expect((await shop.webhook(event(`fake_${paymentId}`))).status).toBe(200);
    expect(await orderCount()).toBe(orders);
    expect((await a.buyer.get(`/payments/${paymentId}`)).body.data).toEqual({ status: 'refunded' });
    expect(await stockOf('microscope')).toBe(0);
    // Sending the same key again repeats the first outcome: the money was returned and no order exists.
    const key = (
      await shop.c.database.connection.collection('payments').findOne({}, { sort: { _id: -1 } })
    )?.idempotencyKey as `${string}-${string}-${string}-${string}-${string}`;
    const again = await payDelayed(a.buyer, a.addressId, key);
    expect([again.status, again.body.error.code]).toEqual([409, 'OUT_OF_STOCK']);
  });
});
