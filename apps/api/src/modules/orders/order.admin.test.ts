import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
let admin: Shopper;
beforeAll(async () => {
  shop = await startShop();
  admin = await shop.admin();
}, 60_000);
afterAll(() => shop.close());

async function placed(slug = 'monopoly', name = 'Buyer') {
  const buyer = await shop.shopper(name);
  const game = await shop.product(slug);
  await buyer.put(`/cart/items/${game.id}`, { quantity: 1 });
  const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id;
  const res = await buyer.post('/orders', {
    addressId,
    idempotencyKey: randomUUID(),
    payment: { provider: 'fake' },
  });
  return { buyer, id: res.body.data.order.id as string };
}

const move = (id: string, status: string) => admin.patch(`/admin/orders/${id}/status`, { status });

describe('admin orders (ADM-4)', () => {
  it('lists orders newest first with the customer name, and pages with a cursor', async () => {
    const first = await placed('monopoly', 'Asha');
    const second = await placed('ballaroo', 'Ravi');
    const page = await admin.get('/admin/orders?limit=1');
    expect(page.status).toBe(200);
    expect(page.body.data).toHaveLength(1);
    expect(page.body.data[0]).toMatchObject({
      id: second.id,
      customerName: 'Ravi',
      status: 'placed',
    });
    const cursor = page.body.meta.nextCursor as string;
    expect(cursor).toBeTruthy();
    const next = await admin.get(`/admin/orders?limit=1&cursor=${cursor}`);
    expect(next.body.data[0]).toMatchObject({ id: first.id, customerName: 'Asha' });
    const all = await admin.get('/admin/orders?limit=100');
    expect(all.body.meta.nextCursor).toBeNull();
  });

  it('filters by status', async () => {
    const { id } = await placed();
    await move(id, 'packed');
    const packed = await admin.get('/admin/orders?status=packed&limit=100');
    expect(packed.body.data.every((o: { status: string }) => o.status === 'packed')).toBe(true);
    expect(packed.body.data.map((o: { id: string }) => o.id)).toContain(id);
  });

  it('shows one order with the customer, the payment result and the next status', async () => {
    const { id } = await placed('monopoly', 'Meena');
    const res = await admin.get(`/admin/orders/${id}`);
    expect(res.body.data).toMatchObject({
      customer: { name: 'Meena' },
      payment: { provider: 'fake', outcome: 'completed' },
      nextStatus: 'packed',
      items: [{ name: expect.any(String), quantity: 1 }],
    });
    expect(res.body.data.customer.email).toMatch(/@/);
  });

  it('moves through every step in order, writing each to the history', async () => {
    const { id } = await placed();
    for (const status of ['packed', 'shipped', 'delivered']) {
      const res = await move(id, status);
      expect([res.status, res.body.data.status]).toEqual([200, status]);
    }
    const order = (await admin.get(`/admin/orders/${id}`)).body.data;
    expect(order.statusHistory.map((s: { status: string }) => s.status)).toEqual([
      'placed',
      'packed',
      'shipped',
      'delivered',
    ]);
    expect(order.nextStatus).toBeNull();
  });

  it('refuses to skip a step, go backwards or repeat one', async () => {
    const { id } = await placed();
    const skip = await move(id, 'shipped');
    expect([skip.status, skip.body.error.code]).toEqual([409, 'INVALID_STATE']);
    await move(id, 'packed');
    expect((await move(id, 'placed')).status).toBe(409);
    expect((await move(id, 'packed')).status).toBe(409);
    expect((await move(id, 'cancelled')).status).toBe(409);
    expect((await admin.get(`/admin/orders/${id}`)).body.data.status).toBe('packed');
  });

  it('refuses to move a cancelled or delivered order', async () => {
    const cancelled = await placed();
    await cancelled.buyer.post(`/orders/${cancelled.id}/cancel`);
    expect((await move(cancelled.id, 'packed')).status).toBe(409);
    const delivered = await placed();
    for (const s of ['packed', 'shipped', 'delivered']) await move(delivered.id, s);
    expect((await move(delivered.id, 'cancelled')).status).toBe(409);
  });

  it('lets a shopper cancel only until the admin packs the order', async () => {
    const { buyer, id } = await placed();
    await move(id, 'packed');
    const res = await buyer.post(`/orders/${id}/cancel`);
    expect([res.status, res.body.error.code]).toEqual([409, 'INVALID_STATE']);
  });

  it('moves a Placed order once when two admins try at the same moment', async () => {
    const { id } = await placed();
    const other = await shop.admin('Second');
    const results = await Promise.all([
      move(id, 'packed'),
      other.patch(`/admin/orders/${id}/status`, { status: 'packed' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const history = (await admin.get(`/admin/orders/${id}`)).body.data.statusHistory;
    expect(history).toHaveLength(2);
  });

  it('answers 404 for an unknown order and 400 for a bad status', async () => {
    expect((await admin.get(`/admin/orders/${'c'.repeat(24)}`)).status).toBe(404);
    const { id } = await placed();
    expect((await move(id, 'teleported')).status).toBe(400);
  });
});
