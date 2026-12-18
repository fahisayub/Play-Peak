import { describe, expect, it } from 'vitest';
import { paymentProviderContract } from './payment.contract';
import { createPaymentRegistry } from './payment.registry';
import { createFakeProvider, signFakeWebhook } from './providers/fake/fake.provider';

const SECRET = 'test-webhook-secret';
const fake = () => createFakeProvider({ webhookSecret: SECRET, production: false });

paymentProviderContract('fake', fake, {
  webhook: {
    sign: (body) => ({ 'x-fake-signature': signFakeWebhook(SECRET, body) }),
    event: { eventId: 'evt_1', providerRef: 'fake_pay_1', outcome: 'completed' },
  },
});

describe('fake provider', () => {
  const request = {
    paymentId: 'pay_1',
    amountMinor: 100,
    currency: 'INR',
    customer: { name: 'Asha Rao', phone: '9876543210', email: 'asha@example.com' },
    description: '1 game',
  };

  it('completes by default and fails when asked', async () => {
    expect((await fake().createPayment(request)).status).toBe('completed');
    const failed = await fake().createPayment({ ...request, simulate: 'failure' });
    expect(failed).toMatchObject({ status: 'failed', reason: 'The test payment was declined.' });
  });

  it('answers requires_action for a delayed payment, but not in production', async () => {
    expect((await fake().createPayment({ ...request, simulate: 'delayed' })).status).toBe(
      'requires_action',
    );
    const live = createFakeProvider({ webhookSecret: SECRET, production: true });
    expect((await live.createPayment({ ...request, simulate: 'delayed' })).status).toBe(
      'completed',
    );
  });

  it('takes rupees only', () => {
    expect(fake().supports({ country: 'IN', currency: 'INR' })).toBe(true);
    expect(fake().supports({ country: 'US', currency: 'USD' })).toBe(false);
  });

  it('ignores a signed event it does not understand', () => {
    const body = Buffer.from('{"hello":1}');
    expect(
      fake().parseWebhook(body, { 'x-fake-signature': signFakeWebhook(SECRET, body) }),
    ).toBeNull();
  });
});

describe('payment registry', () => {
  it('offers only the enabled providers that support the country and currency', () => {
    const registry = createPaymentRegistry(['fake'], { fake });
    expect(registry.available({ country: 'IN', currency: 'INR' }).map((p) => p.id)).toEqual([
      'fake',
    ]);
    expect(registry.available({ country: 'US', currency: 'USD' })).toEqual([]);
    expect(registry.get('fake')?.id).toBe('fake');
    expect(registry.get('razorpay')).toBeUndefined();
  });

  it('stops start-up on a name it does not know and names the choices', () => {
    expect(() => createPaymentRegistry(['stripe'], { fake })).toThrow(
      /"stripe" is not available.*fake/,
    );
  });
});
