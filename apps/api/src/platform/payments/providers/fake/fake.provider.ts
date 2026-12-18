import { createHmac, timingSafeEqual } from 'node:crypto';
import { PaymentProofError, type PaymentProvider, type WebhookEvent } from '../../payment.port';

const SIGNATURE_HEADER = 'x-fake-signature';
const WAITING = { simulate: 'delayed' };

export interface FakeProviderOptions {
  /** Signs and checks fake webhooks in tests. */
  webhookSecret: string;
  /** `delayed` and the webhook only work outside production. */
  production: boolean;
}

export const signFakeWebhook = (secret: string, body: Buffer | string): string =>
  createHmac('sha256', secret).update(body).digest('hex');

interface FakeEventBody {
  eventId?: string;
  providerRef?: string;
  outcome?: string;
  reason?: string;
}

function toEvent({ eventId, providerRef, outcome, reason }: FakeEventBody): WebhookEvent | null {
  if (!eventId || !providerRef) return null;
  if (outcome === 'completed') return { kind: 'paid', eventId, providerRef };
  if (outcome === 'failed') {
    return {
      kind: 'failed',
      eventId,
      providerRef,
      reason: reason ?? 'The payment did not go through.',
    };
  }
  return null;
}

function readEvent(secret: string, rawBody: Buffer, signature: string): WebhookEvent | null {
  const sent = Buffer.from(signature, 'hex');
  const expected = Buffer.from(signFakeWebhook(secret, rawBody), 'hex');
  if (sent.length !== expected.length || !timingSafeEqual(sent, expected)) {
    throw new Error('The webhook signature is wrong.');
  }
  return toEvent(JSON.parse(rawBody.toString('utf8')) as FakeEventBody);
}

/** The test payment the store ships with (PRD: simulated checkout). Takes no real money. */
export function createFakeProvider({
  webhookSecret,
  production,
}: FakeProviderOptions): PaymentProvider {
  return {
    id: 'fake',
    label: 'Test payment',
    mode: 'demo',
    supports: ({ currency }) => currency === 'INR',
    async createPayment({ paymentId, simulate = 'success' }) {
      const providerRef = `fake_${paymentId}`;
      if (simulate === 'failure') {
        return { status: 'failed', providerRef, reason: 'The test payment was declined.' };
      }
      if (simulate === 'delayed' && !production) {
        return { status: 'requires_action', providerRef, clientData: WAITING };
      }
      return { status: 'completed', providerRef };
    },
    resume: async () => WAITING,
    // Nothing happens to a fake payment by itself: only its webhook moves it.
    check: async () => ({ state: 'open' }),
    verifyReturn: async () => {
      throw new PaymentProofError('The test payment has no browser step.');
    },
    parseWebhook: (rawBody, headers) =>
      readEvent(webhookSecret, rawBody, headers[SIGNATURE_HEADER] ?? ''),
    refund: async () => ({ status: 'refunded' }),
  };
}
