import { describe, expect, it } from 'vitest';
import type { PaymentProvider } from './payment.port';

/** Every PaymentProvider adapter must pass this suite (RULES.md §5). */
export function paymentProviderContract(
  name: string,
  create: () => PaymentProvider,
  /** Adapters that can sign a webhook for tests give the signer, so the signature checks run. */
  webhook?: { sign(body: Buffer): Record<string, string>; event: object },
): void {
  describe(`PaymentProvider contract: ${name}`, () => {
    const request = { paymentId: 'pay_1', amountMinor: 69900, currency: 'INR' };

    it('has an id and a label for the checkout panel', () => {
      const provider = create();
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

    it('answers a refund with refunded or refund_pending', async () => {
      const result = await create().refund('ref_1', 100);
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
