import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

/** Staff see every payment and can move money only if they are admins (spec 007, RZP-17, RZP-18). */
let shop: Shop;
let admin: Shopper;
let manager: Shopper;

beforeAll(async () => {
  shop = await startShop();
  admin = await shop.admin('Ada Admin');
  manager = await shop.manager('Mo Manager');
  await shop.setStock('catan', 100);
}, 60_000);
afterAll(() => shop.close());

const payments = () => shop.c.database.connection.collection('payments');
const stockOf = async () => (await shop.product('catan')).stock;

async function buy(simulate: 'success' | 'delayed' = 'success') {
  const buyer = await shop.shopper();
  const game = await shop.product('catan');
  await buyer.put(`/cart/items/${game.id}`, { quantity: 1 });
  const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id as string;
  const placed = await buyer.placeOrder({
    addressId,
    idempotencyKey: randomUUID(),
    payment: { provider: 'fake', simulate },
  });
  const paymentId = (placed.body.data.paymentId ??
    (await payments().findOne({ userId: undefined }))?._id) as string;
  const stored = await payments().findOne(
    { idempotencyKey: { $exists: true } },
    { sort: { _id: -1 } },
  );
  return { buyer, placed, paymentId: paymentId ?? String(stored?._id) };
}

async function paidOrder() {
  const { buyer } = await buy();
  const order = (await buyer.get('/orders')).body.data[0];
  const payment = await payments().findOne({ userId: { $exists: true } }, { sort: { _id: -1 } });
  return {
    buyer,
    orderId: order.id as string,
    orderNumber: order.orderNumber as string,
    paymentId: String(payment?._id),
  };
}

describe('who may see payments', () => {
  it('lets managers and admins read, and turns a shopper away', async () => {
    const shopper = await shop.shopper();
    expect((await admin.get('/admin/payments')).status).toBe(200);
    expect((await manager.get('/admin/payments')).status).toBe(200);
    expect((await shopper.get('/admin/payments')).status).toBe(403);
    expect((await shop.visitor().get('/admin/payments')).status).toBe(401);
  });

  it('lets only admins move money', async () => {
    const { orderId, paymentId } = await paidOrder();
    expect((await manager.post(`/admin/orders/${orderId}/cancel`, { reason: 'Test' })).status).toBe(
      403,
    );
    expect((await manager.post(`/admin/payments/${paymentId}/refund-retry`)).status).toBe(403);
    expect((await manager.post(`/admin/payments/${paymentId}/check`)).status).not.toBe(403);
  });
});

describe('the payments list', () => {
  it('shows each payment with its shopper, amount, status and order number', async () => {
    const { buyer, orderNumber } = await paidOrder();
    const list = await admin.get(`/admin/payments?q=${orderNumber}`);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0]).toMatchObject({
      status: 'completed',
      order: { orderNumber },
      currency: 'INR',
    });
    expect(list.body.data[0].customerName).toBeTruthy();
    expect(list.body.meta).toMatchObject({ nextCursor: null, refundsDue: expect.any(Number) });
    const byEmail = await admin.get(`/admin/payments?q=${encodeURIComponent(buyer.email)}`);
    expect(byEmail.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it('filters by status, searches by payment id, and pages', async () => {
    await buy('delayed');
    const waiting = await admin.get('/admin/payments?status=pending');
    expect(waiting.body.data.length).toBeGreaterThanOrEqual(1);
    expect(waiting.body.data.every((row: { status: string }) => row.status === 'pending')).toBe(
      true,
    );
    const id = waiting.body.data[0].id as string;
    expect(
      (await admin.get(`/admin/payments?q=${id}`)).body.data.map((row: { id: string }) => row.id),
    ).toEqual([id]);
    const first = await admin.get('/admin/payments?limit=1');
    expect(first.body.data).toHaveLength(1);
    const second = await admin.get(`/admin/payments?limit=1&cursor=${first.body.meta.nextCursor}`);
    expect(second.body.data[0].id).not.toBe(first.body.data[0].id);
  });

  it('finds nothing for a search that matches nothing, and refuses a bad status', async () => {
    expect((await admin.get('/admin/payments?q=nobody-at-all')).body.data).toEqual([]);
    expect((await admin.get('/admin/payments?status=bogus')).status).toBe(400);
  });
});

describe('one payment', () => {
  it('shows the items, the order and a timeline of what happened', async () => {
    const { paymentId, orderNumber } = await paidOrder();
    const view = (await admin.get(`/admin/payments/${paymentId}`)).body.data;
    expect(view).toMatchObject({
      id: paymentId,
      status: 'completed',
      order: { orderNumber },
      items: [{ quantity: 1 }],
      canCheck: false,
      canRetryRefund: false,
    });
    expect(view.timeline.map((line: { event: string }) => line.event)).toEqual(['started', 'paid']);
    expect(view.customer.email).toContain('@');
  });

  it('is not found for a made-up or malformed id', async () => {
    expect((await admin.get(`/admin/payments/${'a'.repeat(24)}`)).status).toBe(404);
    expect((await admin.get('/admin/payments/not-an-id')).status).toBe(400);
  });
});

describe('check now', () => {
  it('asks the provider about a waiting payment and notes who asked', async () => {
    await buy('delayed');
    const waiting = (await admin.get('/admin/payments?status=pending')).body.data[0].id as string;
    const checked = await manager.post(`/admin/payments/${waiting}/check`);
    expect(checked.status).toBe(200);
    expect(checked.body.data.status).toBe('pending');
    expect(checked.body.data.timeline.at(-1)).toMatchObject({ event: 'checked', by: 'Mo Manager' });
  });

  it('refuses a payment that is not waiting', async () => {
    const { paymentId } = await paidOrder();
    expect((await admin.post(`/admin/payments/${paymentId}/check`)).status).toBe(409);
  });
});

describe('cancel and refund', () => {
  it('cancels a placed order, puts the game back and returns the money, with who and why on the timeline', async () => {
    const { buyer, orderId, paymentId } = await paidOrder();
    const before = await stockOf();
    const done = await admin.post(`/admin/orders/${orderId}/cancel`, {
      reason: 'Damaged in the warehouse',
    });
    expect(done.status).toBe(200);
    expect(done.body.data).toMatchObject({ status: 'cancelled', payment: { status: 'refunded' } });
    expect(await stockOf()).toBe(before + 1);
    const view = (await admin.get(`/admin/payments/${paymentId}`)).body.data;
    expect(view.status).toBe('refunded');
    expect(view.timeline).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          event: 'refund_due',
          by: 'Ada Admin',
          note: 'Damaged in the warehouse',
        }),
        expect.objectContaining({ event: 'refunded' }),
      ]),
    );
    const own = (await buyer.get(`/orders/${orderId}`)).body.data;
    expect(own).toMatchObject({ status: 'cancelled', refund: { status: 'refunded' } });
  });

  it('also cancels a packed order, but not a shipped one', async () => {
    const packed = await paidOrder();
    await admin.patch(`/admin/orders/${packed.orderId}/status`, { status: 'packed' });
    expect(
      (await admin.post(`/admin/orders/${packed.orderId}/cancel`, { reason: 'Customer asked' }))
        .status,
    ).toBe(200);
    const shipped = await paidOrder();
    await admin.patch(`/admin/orders/${shipped.orderId}/status`, { status: 'packed' });
    await admin.patch(`/admin/orders/${shipped.orderId}/status`, { status: 'shipped' });
    const refused = await admin.post(`/admin/orders/${shipped.orderId}/cancel`, {
      reason: 'Too late',
    });
    expect(refused.status).toBe(409);
  });

  it('needs a reason, and a second cancel does nothing more', async () => {
    const { orderId } = await paidOrder();
    expect((await admin.post(`/admin/orders/${orderId}/cancel`, { reason: '' })).status).toBe(400);
    const before = await stockOf();
    expect((await admin.post(`/admin/orders/${orderId}/cancel`, { reason: 'First' })).status).toBe(
      200,
    );
    expect((await admin.post(`/admin/orders/${orderId}/cancel`, { reason: 'Second' })).status).toBe(
      409,
    );
    expect(await stockOf()).toBe(before + 1);
  });

  it('makes one refund when two admins, or an admin and the shopper, cancel at once', async () => {
    const { buyer, orderId, paymentId } = await paidOrder();
    const before = await stockOf();
    const answers = await Promise.all([
      admin.post(`/admin/orders/${orderId}/cancel`, { reason: 'One' }),
      admin.post(`/admin/orders/${orderId}/cancel`, { reason: 'Two' }),
      buyer.post(`/orders/${orderId}/cancel`),
    ]);
    expect(answers.filter((answer) => answer.status === 200)).toHaveLength(1);
    expect(await stockOf()).toBe(before + 1);
    const due = (await admin.get(`/admin/payments/${paymentId}`)).body.data.timeline.filter(
      (line: { event: string }) => line.event === 'refund_due',
    );
    expect(due).toHaveLength(1);
  });

  it('shows the payment block on the admin order', async () => {
    const { orderId, paymentId } = await paidOrder();
    const order = (await admin.get(`/admin/orders/${orderId}`)).body.data;
    expect(order.payment).toMatchObject({ provider: 'fake', paymentId, status: 'completed' });
  });
});

describe('try the refund again', () => {
  it('sends an owed refund and records who asked, and refuses when nothing is owed', async () => {
    const { paymentId } = await paidOrder();
    expect((await admin.post(`/admin/payments/${paymentId}/refund-retry`)).status).toBe(409);
    await payments().updateOne(
      {
        _id: (
          await payments().findOne(
            { _id: { $exists: true }, status: 'completed' },
            { sort: { _id: -1 } },
          )
        )?._id,
      },
      { $set: { status: 'refund_pending', refundReason: 'cancelled' } },
    );
    const owed = await admin.get('/admin/payments?status=refund_pending');
    expect(owed.body.meta.refundsDue).toBeGreaterThanOrEqual(1);
    const id = owed.body.data[0].id as string;
    const retried = await admin.post(`/admin/payments/${id}/refund-retry`);
    expect(retried.status).toBe(200);
    expect(retried.body.data.status).toBe('refunded');
    expect(retried.body.data.timeline).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ event: 'refund_retried', by: 'Ada Admin' }),
      ]),
    );
  });
});

describe('held units on the product form', () => {
  it('says how many units shoppers are paying for right now', async () => {
    const game = await shop.product('catan');
    await shop.c.database.connection
      .collection('products')
      .updateOne({ slug: 'catan' }, { $set: { holds: [] } });
    expect((await admin.get(`/admin/products/${game.id}`)).body.data.heldUnits).toBe(0);
    await buy('delayed');
    expect(
      (await admin.get(`/admin/products/${game.id}`)).body.data.heldUnits,
    ).toBeGreaterThanOrEqual(1);
  });
});
