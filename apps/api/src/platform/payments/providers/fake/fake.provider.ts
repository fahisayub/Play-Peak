import { createHmac, timingSafeEqual } from 'node:crypto';
import type { PaymentProvider, WebhookEvent } from '../../payment.port';

const SIGNATURE_HEADER = 'x-fake-signature';

export interface FakeProviderOptions {
  /** Signs and checks fake webhooks in tests. */
  webhookSecret: string;
  /** `delayed` and the webhook only work outside production. */
  production: boolean;
}

export const signFakeWebhook = (secret: string, body: Buffer | string): string =>
  createHmac('sha256', secret).update(body).digest('hex');

/** The test payment the store ships with (PRD: simulated checkout). Takes no real money. */
export function createFakeProvider({
  webhookSecret,
  production,
}: FakeProviderOptions): PaymentProvider {
  return {
    id: 'fake',
    label: 'Test payment',
    supports: ({ currency }) => currency === 'INR',
    async createPayment({ paymentId, simulate = 'success' }) {
      const providerRef = `fake_${paymentId}`;
      if (simulate === 'failure') {
        return { status: 'failed', providerRef, reason: 'The test payment was declined.' };
      }
      if (simulate === 'delayed' && !production) {
        return { status: 'requires_action', providerRef, clientData: { simulate: 'delayed' } };
      }
      return { status: 'completed', providerRef };
    },
    parseWebhook(rawBody, headers): WebhookEvent | null {
      const sent = Buffer.from(headers[SIGNATURE_HEADER] ?? '', 'hex');
      const expected = Buffer.from(signFakeWebhook(webhookSecret, rawBody), 'hex');
      if (sent.length !== expected.length || !timingSafeEqual(sent, expected)) {
        throw new Error('The webhook signature is wrong.');
      }
      const body = JSON.parse(rawBody.toString('utf8')) as Partial<WebhookEvent>;
      if (
        !body.eventId ||
        !body.providerRef ||
        (body.outcome !== 'completed' && body.outcome !== 'failed')
      ) {
        return null;
      }
      return {
        eventId: body.eventId,
        providerRef: body.providerRef,
        outcome: body.outcome,
        reason: body.reason,
      };
    },
    async refund() {
      return { status: 'refunded' };
    },
  };
}
