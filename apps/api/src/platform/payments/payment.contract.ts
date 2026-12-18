import { describe, expect, it } from 'vitest';
import { PaymentProofError, type PaymentProvider, type StartedPayment } from './payment.port';

/** Every PaymentProvider adapter must pass this suite (docs/RULES.md §5). */
export function paymentProviderContract(
  name: string,
  create: () => PaymentProvider,
  options: {
    /** Adapters that can sign a webhook for tests give the signer, so the signature checks run. */
    webhook?: { sign(body: Buffer): Record<string, string>; event: object };
    /** Adapters that cannot refund before money was taken give a way to take it, so the refund check runs. */
    pay?: (payment: StartedPayment) => Promise<void>;
  } = {},
): void {
  const { webhook, pay } = options;
  describe(`PaymentProvider contract: ${name}`, () => {
    const request = {
      paymentId: 'pay_1',
      amountMinor: 69900,
      currency: 'INR',
      customer: { name: 'Asha Rao', phone: '9876543210', email: 'asha@example.com' },
      description: '1 game',
    };
    const started = async (provider: PaymentProvider): Promise<StartedPayment> => {
      const outcome = await provider.createPayment({ ...request, simulate: 'delayed' });
      if (outcome.status === 'failed') throw new Error(outcome.reason);
      return { ...request, providerRef: outcome.providerRef };
    };

    it('has an id, a label for the checkout panel and says whether it moves real money', () => {
      const provider = create();
      expect(['demo', 'test', 'live']).toContain(provider.mode);
      expect(provider.id).toMatch(/^[a-z][a-z0-9_-]*$/);
      expect(provider.label.length).toBeGreaterThan(0);
    });

    it('answers one of the three outcomes, and a completed one has a reference', async () => {
      const outcome = await create().createPayment(request);
      expect(['completed', 'requires_action', 'failed']).toContain(outcome.status);
      if (outcome.status === 'completed') expect(outcome.providerRef.length).toBeGreaterThan(0);
    });

    it('gives the same reference when asked twice for the same payment', async () => {
      const provider = create();
      const first = await provider.createPayment(request);
      const second = await provider.createPayment(request);
      if (first.status !== 'failed' && second.status !== 'failed') {
        expect(second.providerRef).toBe(first.providerRef);
      }
    });

    it('never puts card or vendor data in a failure reason', async () => {
      const outcome = await create().createPayment({ ...request, simulate: 'failure' });
      if (outcome.status === 'failed') expect(outcome.reason).not.toMatch(/\d{12,}/);
    });

    it('refuses a currency it cannot take', () => {
      expect(create().supports({ country: 'IN', currency: 'XXX' })).toBe(false);
    });

    it('says a payment nobody has paid yet is not paid', async () => {
      const provider = create();
      const result = await provider.check(await started(provider), { capture: true });
      expect(result.state).not.toBe('paid');
    });

    it('can reopen a payment that is waiting, with text values only', async () => {
      const provider = create();
      const data = await provider.resume(await started(provider));
      for (const value of Object.values(data ?? {})) expect(typeof value).toBe('string');
    });

    it('refuses proof that was made up', async () => {
      const provider = create();
      await expect(
        provider.verifyReturn(await started(provider), { signature: 'made-up' }, { capture: true }),
      ).rejects.toThrow(PaymentProofError);
    });

    it('answers a refund with refunded or refund_pending', async () => {
      const provider = create();
      const payment = await started(provider);
      await pay?.(payment);
      const { providerRef, amountMinor } = payment;
      const result = await provider.refund({
        providerRef,
        amountMinor,
        idempotencyKey: 'pay_1_refund',
      });
      expect(['refunded', 'refund_pending']).toContain(result.status);
    });

    if (webhook) {
      it('accepts a correctly signed webhook and rejects a wrong signature', () => {
        const provider = create();
        const body = Buffer.from(JSON.stringify(webhook.event));
        const parsed = provider.parseWebhook(body, webhook.sign(body));
        expect(parsed?.eventId).toBeTruthy();
        expect(() => provider.parseWebhook(body, { 'x-fake-signature': '00' })).toThrow();
        expect(() =>
          provider.parseWebhook(Buffer.from('{"changed":true}'), webhook.sign(body)),
        ).toThrow();
      });
    }
  });
}
