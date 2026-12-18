import { createHmac, randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startRazorpayStub, type RazorpayStub } from '../../../test/razorpay-stub';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';
import { sign } from '../../platform/payments/providers/razorpay/razorpay.webhook';

/** The whole shop wired to Razorpay's stand-in: real routes, real database, real signatures. */
const KEY_ID = 'rzp_test_wiring';
const KEY_SECRET = 'wiring-key-secret';
const WEBHOOK_SECRET = 'wiring-webhook-secret';
let shop: Shop;
let stub: RazorpayStub;

beforeAll(async () => {
  stub = await startRazorpayStub(KEY_ID, KEY_SECRET);
  shop = await startShop({
    ENABLED_PAYMENT_PROVIDERS: 'razorpay',
    RAZORPAY_KEY_ID: KEY_ID,
    RAZORPAY_KEY_SECRET: KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
    RAZORPAY_API_URL: stub.url,
  });
  // Enough on the shelf that no test waits on another's reservation.
  await Promise.all(['catan', 'dig-up'].map((slug) => shop.setStock(slug, 50)));
}, 60_000);
afterAll(async () => {
  await shop.close();
  await stub.close();
});

const stockOf = async (slug: string) => (await shop.product(slug)).stock;

async function startPayment(slug: string) {
  const buyer = await shop.shopper();
  const game = await shop.product(slug);
  await buyer.put(`/cart/items/${game.id}`, { quantity: 1 });
  const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id as string;
  const placed = await buyer.placeOrder({
    addressId,
    idempotencyKey: randomUUID(),
    payment: { provider: 'razorpay' },
  });
  if (!placed.body.data) throw new Error(JSON.stringify(placed.body));
  return { buyer, placed, paymentId: placed.body.data.paymentId as string };
}

const proof = (orderId: string, paymentId: string) => ({
  razorpay_payment_id: paymentId,
  razorpay_signature: createHmac('sha256', KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex'),
});

function sendWebhook(event: object, id = randomUUID()) {
  const raw = JSON.stringify(event);
  return request(shop.c.app)
    .post('/api/v1/payments/webhooks/razorpay')
    .set('content-type', 'application/json')
    .set('x-razorpay-signature', sign(WEBHOOK_SECRET, raw))
    .set('x-razorpay-event-id', id)
    .send(raw);
}

const captured = (payment: object) => ({
  event: 'payment.captured',
  payload: { payment: { entity: payment } },
});

async function statusOf(buyer: Shopper, paymentId: string) {
  return (await buyer.get(`/payments/${paymentId}`)).body.data as {
    status: string;
    orderId?: string;
  };
}

describe('Razorpay, end to end against the stand-in', () => {
  it('lists Razorpay as a test-mode provider', async () => {
    const buyer = await shop.shopper();
    const list = await buyer.get('/payment-providers');
    expect(list.body.data).toEqual([
      { id: 'razorpay', label: 'UPI, cards and net banking', mode: 'test' },
    ]);
  });

  it('opens a window with the shopper’s details prefilled, and never the secret', async () => {
    const { placed, buyer } = await startPayment('catan');
    expect(placed.status).toBe(202);
    expect(placed.body.data).toMatchObject({
      status: 'requires_action',
      provider: 'razorpay',
      clientData: {
        keyId: KEY_ID,
        prefillName: ADDRESS.name,
        prefillEmail: buyer.email,
        currency: 'INR',
      },
    });
    expect(JSON.stringify(placed.body)).not.toContain(KEY_SECRET);
  });

  it('turns a confirmed payment into one order, taking the stock once', async () => {
    const before = await stockOf('dig-up');
    const { buyer, placed, paymentId } = await startPayment('dig-up');
    const orderId = placed.body.data.clientData.orderId as string;
    const made = stub.pay(orderId, 'captured');
    const sent = await buyer.post(`/payments/${paymentId}/confirm`, {
      proof: proof(orderId, made.id),
    });
    expect(sent.body.data).toMatchObject({ status: 'completed', orderId: expect.any(String) });
    // The same news arriving again, from the browser and from the webhook, changes nothing.
    await buyer.post(`/payments/${paymentId}/confirm`, { proof: proof(orderId, made.id) });
    const hook = await sendWebhook(captured(made));
    expect([hook.status, hook.body]).toEqual([200, expect.anything()]);
    expect(await stockOf('dig-up')).toBe(before - 1);
    expect((await buyer.get('/orders')).body.data).toHaveLength(1);
  });

  it('finishes from the webhook alone when the shopper never comes back', async () => {
    const { buyer, placed, paymentId } = await startPayment('catan');
    const made = stub.pay(placed.body.data.clientData.orderId, 'captured', 'card');
    expect((await sendWebhook(captured(made))).status).toBe(200);
    expect(await statusOf(buyer, paymentId)).toMatchObject({ status: 'completed' });
    const order = (await buyer.get('/orders')).body.data[0];
    const stored = await shop.c.database.connection
      .collection('orders')
      .findOne({ orderNumber: order.orderNumber });
    expect(stored?.paymentResult).toMatchObject({ method: 'card' });
  });

  it('finishes from a status read when the browser and the webhook both failed', async () => {
    const { buyer, placed, paymentId } = await startPayment('catan');
    stub.pay(placed.body.data.clientData.orderId, 'captured');
    expect(await statusOf(buyer, paymentId)).toMatchObject({ status: 'completed' });
  });

  it('takes money a bank only set aside when it hears about it', async () => {
    const { buyer, placed, paymentId } = await startPayment('catan');
    const made = stub.pay(placed.body.data.clientData.orderId, 'authorized');
    const event = { event: 'payment.authorized', payload: { payment: { entity: made } } };
    expect((await sendWebhook(event)).status).toBe(200);
    expect(made.status).toBe('captured');
    expect(await statusOf(buyer, paymentId)).toMatchObject({ status: 'completed' });
  });

  it('refuses a webhook with a wrong signature and a confirmation with made-up proof', async () => {
    const { buyer, placed, paymentId } = await startPayment('catan');
    const raw = JSON.stringify(captured({ id: 'pay_x', order_id: 'order_x' }));
    const bad = await request(shop.c.app)
      .post('/api/v1/payments/webhooks/razorpay')
      .set('content-type', 'application/json')
      .set('x-razorpay-signature', 'ab'.repeat(32))
      .send(raw);
    expect(bad.status).toBe(400);
    const made = stub.pay(placed.body.data.clientData.orderId, 'captured');
    const forged = await buyer.post(`/payments/${paymentId}/confirm`, {
      proof: { razorpay_payment_id: made.id, razorpay_signature: 'forged' },
    });
    expect(forged.status).toBe(400);
  });

  it('refunds the whole amount, once, when an order is cancelled', async () => {
    const before = await stockOf('catan');
    const { buyer, placed, paymentId } = await startPayment('catan');
    const orderId = placed.body.data.clientData.orderId as string;
    const made = stub.pay(orderId, 'captured');
    await buyer.post(`/payments/${paymentId}/confirm`, { proof: proof(orderId, made.id) });
    const order = (await buyer.get('/orders')).body.data[0];
    expect((await buyer.post(`/orders/${order.id}/cancel`)).status).toBe(200);
    expect(await statusOf(buyer, paymentId)).toMatchObject({ status: 'refunded' });
    expect(made.status).toBe('refunded');
    expect(await stockOf('catan')).toBe(before);
    expect(stub.requests.filter((item) => item.path.endsWith('/refund'))).toHaveLength(1);
  });
});
