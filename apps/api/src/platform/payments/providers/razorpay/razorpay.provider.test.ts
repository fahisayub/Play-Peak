import { createHmac } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { startRazorpayStub, type RazorpayStub } from '../../../../../test/razorpay-stub';
import { paymentProviderContract } from '../../payment.contract';
import { PaymentProofError, type StartedPayment } from '../../payment.port';
import { createRazorpayProvider, modeOfKey } from './razorpay.provider';
import { sign } from './razorpay.webhook';

const KEY_ID = 'rzp_test_abc123';
const KEY_SECRET = 'key-secret-for-tests';
const WEBHOOK_SECRET = 'webhook-secret-for-tests';
let stub: RazorpayStub;

beforeAll(async () => {
  stub = await startRazorpayStub(KEY_ID, KEY_SECRET);
});
afterAll(() => stub.close());

const razorpay = () =>
  createRazorpayProvider({
    keyId: KEY_ID,
    keySecret: KEY_SECRET,
    webhookSecret: WEBHOOK_SECRET,
    apiUrl: stub.url,
  });

const request = {
  paymentId: 'pay_abc',
  amountMinor: 69900,
  currency: 'INR',
  customer: { name: 'Asha Rao', phone: '9876543210', email: 'asha@example.com' },
  description: '1 game',
};

async function started(id = 'pay_abc'): Promise<StartedPayment> {
  const outcome = await razorpay().createPayment({ ...request, paymentId: id });
  if (outcome.status !== 'requires_action') throw new Error('expected a window');
  return { ...request, paymentId: id, providerRef: outcome.providerRef };
}

const signed = (orderId: string, paymentId: string) =>
  createHmac('sha256', KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');

paymentProviderContract('razorpay', razorpay, {
  webhook: {
    sign: (body) => ({ 'x-razorpay-signature': sign(WEBHOOK_SECRET, body) }),
    event: {
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_1',
            order_id: 'order_1',
            amount: 100,
            currency: 'INR',
            status: 'captured',
            method: 'upi',
          },
        },
      },
    },
  },
  pay: async ({ providerRef }) => void stub.pay(providerRef, 'captured'),
});

describe('razorpay: starting a payment', () => {
  it('makes one order per payment and hands the browser only public values', async () => {
    const outcome = await razorpay().createPayment({ ...request, paymentId: 'pay_data' });
    expect(outcome.status).toBe('requires_action');
    const sent = stub.requests.find((item) => item.body.receipt === 'pay_data');
    expect(sent?.body).toMatchObject({ amount: 69900, currency: 'INR', unique_receipt: true });
    const data = outcome.status === 'requires_action' ? outcome.clientData : {};
    expect(data).toMatchObject({
      keyId: KEY_ID,
      amountMinor: '69900',
      prefillContact: '9876543210',
    });
    expect(JSON.stringify(data)).not.toContain(KEY_SECRET);
  });

  it('refuses an amount Razorpay cannot take', async () => {
    const outcome = await razorpay().createPayment({ ...request, amountMinor: 50 });
    expect(outcome.status).toBe('failed');
  });

  it('is not retried when Razorpay is down, because a second order could be a double charge', async () => {
    stub.failNext(/\/v1\/orders$/, 503, 1);
    await expect(razorpay().createPayment({ ...request, paymentId: 'pay_down' })).rejects.toThrow();
  });

  it('says whether the keys are test or live', () => {
    expect([modeOfKey('rzp_test_x'), modeOfKey('rzp_live_x')]).toEqual(['test', 'live']);
  });
});

describe('razorpay: asking what happened', () => {
  let order: StartedPayment;
  beforeEach(async () => {
    order = await started(`pay_${stub.orders.length}`);
  });

  it('reports a captured charge with its method and amount', async () => {
    stub.pay(order.providerRef, 'captured', 'card');
    const result = await razorpay().check(order, { capture: true });
    expect(result).toMatchObject({
      state: 'paid',
      charge: { method: 'card', amountMinor: 69900, currency: 'INR' },
    });
  });

  it('takes money a bank only set aside, for exactly the amount, when told to', async () => {
    const made = stub.pay(order.providerRef, 'authorized');
    expect(await razorpay().check(order, { capture: false })).toEqual({ state: 'open' });
    expect(made.status).toBe('authorized');
    expect(await razorpay().check(order, { capture: true })).toMatchObject({ state: 'paid' });
    expect(made.status).toBe('captured');
    const call = stub.requests.find((item) => item.path.endsWith(`${made.id}/capture`));
    expect(call?.body).toEqual({ amount: 69900, currency: 'INR' });
  });

  it('says open when nothing was paid and when only an attempt failed', async () => {
    expect(await razorpay().check(order, { capture: true })).toEqual({ state: 'open' });
    stub.pay(order.providerRef, 'failed');
    expect(await razorpay().check(order, { capture: true })).toEqual({ state: 'open' });
  });

  it('asks again when Razorpay is briefly busy, but gives up after a few tries', async () => {
    stub.failNext(/\/payments$/, 503, 2);
    expect(await razorpay().check(order, { capture: true })).toEqual({ state: 'open' });
    stub.failNext(/\/payments$/, 503, 3);
    await expect(razorpay().check(order, { capture: true })).rejects.toThrow();
  });
});

describe('razorpay: the browser’s proof', () => {
  it('accepts a signature made over our own order id and checks with Razorpay', async () => {
    const order = await started('pay_proof');
    const made = stub.pay(order.providerRef, 'captured');
    const result = await razorpay().verifyReturn(
      order,
      { razorpay_payment_id: made.id, razorpay_signature: signed(order.providerRef, made.id) },
      { capture: true },
    );
    expect(result).toMatchObject({ state: 'paid' });
  });

  it('refuses a signature for another order, a missing one, and a payment of another order', async () => {
    const order = await started('pay_proof_2');
    const other = await started('pay_proof_3');
    const made = stub.pay(other.providerRef, 'captured');
    const attempt = (proof: Record<string, string>) =>
      razorpay().verifyReturn(order, proof, { capture: true });
    await expect(
      attempt({
        razorpay_payment_id: made.id,
        razorpay_signature: signed(other.providerRef, made.id),
      }),
    ).rejects.toThrow(PaymentProofError);
    await expect(attempt({ razorpay_payment_id: made.id })).rejects.toThrow(PaymentProofError);
    await expect(attempt({})).rejects.toThrow(PaymentProofError);
    // A correctly signed payment that belongs to a different order is still refused.
    await expect(
      attempt({
        razorpay_payment_id: made.id,
        razorpay_signature: signed(order.providerRef, made.id),
      }),
    ).rejects.toThrow(PaymentProofError);
  });
});

describe('razorpay: webhooks', () => {
  const body = (event: object) => Buffer.from(JSON.stringify(event));
  const parse = (event: object, headers: Record<string, string> = {}) => {
    const raw = body(event);
    return razorpay().parseWebhook(raw, {
      'x-razorpay-signature': sign(WEBHOOK_SECRET, raw),
      ...headers,
    });
  };
  const entity = {
    id: 'pay_9',
    order_id: 'order_9',
    amount: 69900,
    currency: 'INR',
    status: 'captured',
    method: 'netbanking',
  };

  it('turns a captured payment into a paid event with the charge, using Razorpay’s event id', () => {
    const event = parse(
      { event: 'payment.captured', created_at: 1_700_000_000, payload: { payment: { entity } } },
      { 'x-razorpay-event-id': 'evt_77' },
    );
    expect(event).toMatchObject({
      kind: 'paid',
      eventId: 'evt_77',
      providerRef: 'order_9',
      charge: { providerPaymentRef: 'pay_9', method: 'netbanking', amountMinor: 69900 },
    });
    expect(event && 'at' in event && event.at?.toISOString()).toBe('2023-11-14T22:13:20.000Z');
  });

  it('treats order.paid like a captured payment, and an authorized one as a reason to ask', () => {
    expect(parse({ event: 'order.paid', payload: { payment: { entity } } })).toMatchObject({
      kind: 'paid',
    });
    expect(parse({ event: 'payment.authorized', payload: { payment: { entity } } })).toMatchObject({
      kind: 'recheck',
      providerRef: 'order_9',
    });
  });

  it('turns refund events into refund news', () => {
    const refund = { id: 'rfnd_1', payment_id: 'pay_9' };
    expect(
      parse({ event: 'refund.processed', payload: { refund: { entity: refund } } }),
    ).toMatchObject({
      kind: 'refund',
      providerPaymentRef: 'pay_9',
      refundRef: 'rfnd_1',
      outcome: 'processed',
    });
    expect(
      parse({ event: 'refund.failed', payload: { refund: { entity: refund } } }),
    ).toMatchObject({ outcome: 'failed' });
  });

  it('ignores what it does not use: failed attempts, other events, payments without our order', () => {
    expect(parse({ event: 'payment.failed', payload: { payment: { entity } } })).toBeNull();
    expect(parse({ event: 'subscription.charged', payload: {} })).toBeNull();
    expect(
      parse({
        event: 'payment.captured',
        payload: { payment: { entity: { ...entity, order_id: null } } },
      }),
    ).toBeNull();
  });

  it('gives the same id to the same body when Razorpay sent none, and rejects a bad signature', () => {
    const event = { event: 'order.paid', payload: { payment: { entity } } };
    const first = parse(event);
    expect(first?.eventId).toBe(parse(event)?.eventId);
    expect(() =>
      razorpay().parseWebhook(body(event), { 'x-razorpay-signature': 'ab'.repeat(32) }),
    ).toThrow();
    expect(() => razorpay().parseWebhook(body(event), {})).toThrow();
  });
});

describe('razorpay: refunds', () => {
  it('sends the idempotency key, and the same key gives back the same refund', async () => {
    const order = await started('pay_refund');
    const made = stub.pay(order.providerRef, 'captured');
    const ask = () =>
      razorpay().refund({
        providerRef: order.providerRef,
        providerPaymentRef: made.id,
        amountMinor: 69900,
        idempotencyKey: 'pay_refund_refund',
      });
    const first = await ask();
    expect(first).toMatchObject({ status: 'refunded', refundRef: expect.stringMatching(/^rfnd_/) });
    expect(await ask()).toEqual(first);
    const sent = stub.requests.filter((item) => item.path.endsWith(`${made.id}/refund`));
    expect(sent.every((item) => item.headers['x-refund-idempotency'] === 'pay_refund_refund')).toBe(
      true,
    );
  });

  it('finds the charge itself when it was not told, and treats "already refunded" as done', async () => {
    const order = await started('pay_refund_2');
    stub.pay(order.providerRef, 'captured');
    const first = await razorpay().refund({
      providerRef: order.providerRef,
      amountMinor: 69900,
      idempotencyKey: 'key-one-0001',
    });
    const again = await razorpay().refund({
      providerRef: order.providerRef,
      amountMinor: 69900,
      idempotencyKey: 'key-two-0002',
    });
    expect(again).toEqual(first);
  });

  it('fails when there is nothing to refund yet', async () => {
    const order = await started('pay_refund_3');
    await expect(
      razorpay().refund({
        providerRef: order.providerRef,
        amountMinor: 100,
        idempotencyKey: 'key-three-003',
      }),
    ).rejects.toThrow('no charge');
  });
});

describe('razorpay: the keys', () => {
  it('is refused by Razorpay when the secret is wrong, and says so as a failure', async () => {
    const wrong = createRazorpayProvider({
      keyId: KEY_ID,
      keySecret: 'nope',
      webhookSecret: 'x',
      apiUrl: stub.url,
    });
    await expect(wrong.createPayment({ ...request, paymentId: 'pay_wrong' })).rejects.toThrow();
  });
});
