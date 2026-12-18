import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  PaymentProofError,
  type PaymentMode,
  type PaymentProvider,
  type StartedPayment,
} from '../../payment.port';
import { createRazorpayClient } from './razorpay.client';
import { createRazorpayOperations } from './razorpay.operations';
import {
  eventIdOf,
  signatureMatches,
  toWebhookEvent,
  type RazorpayEvent,
} from './razorpay.webhook';

const DEFAULT_API = 'https://api.razorpay.com';
/** Razorpay takes whole paise and nothing under ₹1. */
const MIN_AMOUNT_MINOR = 100;
const SHOP_NAME = 'Play Peak';
const BRAND_COLOUR = '#f7d21a';
const SIGNATURE_HEADER = 'x-razorpay-signature';
const EVENT_ID_HEADER = 'x-razorpay-event-id';

export interface RazorpayOptions {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  /** Set only by tests, to point at a local stand-in. */
  apiUrl?: string;
}

/** Test keys start `rzp_test_`, live keys `rzp_live_`. */
export const modeOfKey = (keyId: string): PaymentMode =>
  keyId.startsWith('rzp_live_') ? 'live' : 'test';

/** What the shopper's browser needs to open the window. Public by design: the secret is never in it. */
function windowData(keyId: string, payment: StartedPayment): Record<string, string> {
  return {
    keyId,
    orderId: payment.providerRef,
    amountMinor: String(payment.amountMinor),
    currency: payment.currency,
    name: SHOP_NAME,
    description: payment.description,
    prefillName: payment.customer.name,
    prefillContact: payment.customer.phone,
    prefillEmail: payment.customer.email,
    themeColor: BRAND_COLOUR,
  };
}

const sameText = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

type Calls = ReturnType<typeof createRazorpayOperations>;

/** The browser's proof: Razorpay signs our stored order id with the payment id, using the key secret. */
function proofChecker(keySecret: string, calls: Calls): PaymentProvider['verifyReturn'] {
  return async (payment, proof, { capture }) => {
    const paymentId = proof.razorpay_payment_id ?? '';
    const expected = createHmac('sha256', keySecret)
      .update(`${payment.providerRef}|${paymentId}`)
      .digest('hex');
    if (!paymentId || !sameText(proof.razorpay_signature ?? '', expected)) {
      throw new PaymentProofError('The signature does not match this payment.');
    }
    const found = await calls.payment(paymentId);
    if (found.order_id !== payment.providerRef) {
      throw new PaymentProofError('The payment belongs to another order.');
    }
    return calls.resultFor(payment, found, capture);
  };
}

/** Razorpay Standard Checkout, behind our payment interface (spec 007). */
export function createRazorpayProvider(options: RazorpayOptions): PaymentProvider {
  const { keyId, keySecret, webhookSecret } = options;
  const calls = createRazorpayOperations(
    createRazorpayClient({ keyId, keySecret, baseUrl: options.apiUrl ?? DEFAULT_API }),
  );

  return {
    id: 'razorpay',
    label: 'UPI, cards and net banking',
    mode: modeOfKey(keyId),
    supports: ({ currency }) => currency === 'INR',

    async createPayment(request) {
      if (request.amountMinor < MIN_AMOUNT_MINOR) {
        return { status: 'failed', reason: 'This amount is too small to pay online.' };
      }
      const order = await calls.createOrder({
        amount: request.amountMinor,
        currency: request.currency,
        receipt: request.paymentId,
        unique_receipt: true,
        notes: { paymentId: request.paymentId },
      });
      const clientData = windowData(keyId, { ...request, providerRef: order.id });
      return { status: 'requires_action', providerRef: order.id, clientData };
    },

    resume: async (payment) => windowData(keyId, payment),
    check: calls.check,
    verifyReturn: proofChecker(keySecret, calls),

    parseWebhook(rawBody, headers) {
      if (!signatureMatches(webhookSecret, rawBody, headers[SIGNATURE_HEADER])) {
        throw new Error('The webhook signature is wrong.');
      }
      const event = JSON.parse(rawBody.toString('utf8')) as RazorpayEvent;
      return toWebhookEvent(event, eventIdOf(rawBody, headers[EVENT_ID_HEADER]));
    },

    refund: calls.refund,
  };
}
