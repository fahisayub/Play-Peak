import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop } from '../../../test/shop-fixture';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());

async function placed(slug: string, quantity = 2) {
  const buyer = await shop.shopper();
  const game = await shop.product(slug);
  await buyer.put(`/cart/items/${game.id}`, { quantity });
  const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id;
  const res = await buyer.post('/orders', {
    addressId,
    idempotencyKey: randomUUID(),
    payment: { provider: 'fake' },
  });
  return {
    buyer,
    order: res.body.data.order as { id: string },
    stockAfter: (await shop.product(slug)).stock,
  };
}

describe('cancel an order (ORD-2)', () => {
  it('cancels a Placed order, puts the stock back, and records the change in the history', async () => {
    const before = (await shop.product('monopoly')).stock;
    const { buyer, order } = await placed('monopoly');
    expect((await shop.product('monopoly')).stock).toBe(before - 2);
    const res = await buyer.post(`/orders/${order.id}/cancel`);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('cancelled');
    expect(res.body.data.statusHistory.map((s: { status: string }) => s.status)).toEqual([
      'placed',
      'cancelled',
    ]);
    expect((await shop.product('monopoly')).stock).toBe(before);
  });

  it('changes nothing the second time: stock goes back once', async () => {
    const before = (await shop.product('ballaroo')).stock;
    const { buyer, order } = await placed('ballaroo');
    await buyer.post(`/orders/${order.id}/cancel`);
    const again = await buyer.post(`/orders/${order.id}/cancel`);
    expect([again.status, again.body.error.code]).toEqual([409, 'INVALID_STATE']);
    expect((await shop.product('ballaroo')).stock).toBe(before);
  });

  it('puts the stock back once when two cancels arrive together', async () => {
    const before = (await shop.product('full-plate')).stock;
    const { buyer, order } = await placed('full-plate');
    const results = await Promise.all([
      buyer.post(`/orders/${order.id}/cancel`),
      buyer.post(`/orders/${order.id}/cancel`),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await shop.product('full-plate')).stock).toBe(before);
  });

  it('refuses once the order is packed, shipped or delivered', async () => {
    const { buyer, order } = await placed('dig-up', 1);
    const orders = shop.c.database.connection.collection('orders');
    for (const status of ['packed', 'shipped', 'delivered']) {
      await orders.updateOne(
        { _id: new (await import('mongoose')).Types.ObjectId(order.id) },
        { $set: { status } },
      );
      const res = await buyer.post(`/orders/${order.id}/cancel`);
      expect([res.status, res.body.error.code]).toEqual([409, 'INVALID_STATE']);
    }
  });

  it('shows and cancels only your own order: another person gets 404', async () => {
    const { buyer, order } = await placed('jenga-classic', 1);
    const stranger = await shop.shopper();
    expect((await stranger.get(`/orders/${order.id}`)).status).toBe(404);
    expect((await stranger.post(`/orders/${order.id}/cancel`)).status).toBe(404);
    expect((await buyer.get(`/orders/${order.id}`)).status).toBe(200);
    expect((await buyer.get('/orders/not-an-id')).status).toBe(400);
    expect((await buyer.get(`/orders/${'a'.repeat(24)}`)).status).toBe(404);
  });

  it('links an item to its page only while the game is on sale', async () => {
    const { buyer, order } = await placed('fruit-puzzles', 1);
    expect((await buyer.get(`/orders/${order.id}`)).body.data.items[0].slug).toBe('fruit-puzzles');
    await shop.c.database.connection
      .collection('products')
      .updateOne({ slug: 'fruit-puzzles' }, { $set: { archived: true } });
    expect((await buyer.get(`/orders/${order.id}`)).body.data.items[0].slug).toBeNull();
  });
});
