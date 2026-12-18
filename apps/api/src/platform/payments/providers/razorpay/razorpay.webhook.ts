import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { WebhookEvent } from '../../payment.port';
import { chargeOf, type RazorpayPayment } from './razorpay.mapping';

export const sign = (secret: string, body: Buffer | string): string =>
  createHmac('sha256', secret).update(body).digest('hex');

/** True when the signature is the HMAC of exactly these bytes, compared in constant time. */
export function signatureMatches(
  secret: string,
  rawBody: Buffer,
  sent: string | undefined,
): boolean {
  const given = Buffer.from(sent ?? '', 'hex');
  const expected = Buffer.from(sign(secret, rawBody), 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export interface RazorpayEvent {
  event?: string;
  created_at?: number;
  payload?: {
    payment?: { entity?: RazorpayPayment };
    refund?: { entity?: { id: string; payment_id: string } };
  };
}

interface Base {
  eventId: string;
  at?: Date;
}

/** A payment made without one of our orders is not ours to complete. */
function paidEvent(base: Base, payment: RazorpayPayment | undefined): WebhookEvent | null {
  if (!payment?.order_id) return null;
  return { ...base, kind: 'paid', providerRef: payment.order_id, charge: chargeOf(payment) };
}

function recheckEvent(base: Base, payment: RazorpayPayment | undefined): WebhookEvent | null {
  return payment?.order_id ? { ...base, kind: 'recheck', providerRef: payment.order_id } : null;
}

function refundEvent(base: Base, event: RazorpayEvent): WebhookEvent | null {
  const refund = event.payload?.refund?.entity;
  if (!refund) return null;
  return {
    ...base,
    kind: 'refund',
    providerPaymentRef: refund.payment_id,
    refundRef: refund.id,
    outcome: event.event === 'refund.failed' ? 'failed' : 'processed',
  };
}

/**
 * Puts one Razorpay event into our words, after the signature was checked. `payment.failed` is about one attempt
 * (the shopper may try again in the same window), so it is not news for us. Anything we do not use is ignored.
 */
export function toWebhookEvent(event: RazorpayEvent, eventId: string): WebhookEvent | null {
  const base = { eventId, ...(event.created_at ? { at: new Date(event.created_at * 1000) } : {}) };
  const payment = event.payload?.payment?.entity;
  switch (event.event) {
    case 'payment.captured':
    case 'order.paid':
      return paidEvent(base, payment);
    case 'payment.authorized':
      return recheckEvent(base, payment);
    case 'refund.processed':
    case 'refund.failed':
      return refundEvent(base, event);
    default:
      return null;
  }
}

/** Razorpay's id for an event is the same on every retry; without one, the body itself identifies it. */
export const eventIdOf = (rawBody: Buffer, header: string | undefined): string =>
  header || createHash('sha256').update(rawBody).digest('hex');
