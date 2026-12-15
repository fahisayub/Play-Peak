import type { PaymentSimulation } from './payment.types';

export interface PaymentRequest {
  /** Our payment record id: the provider reference for the same payment must never change. */
  paymentId: string;
  amountMinor: number;
  currency: string;
  /** Only the fake provider reads this, and only outside production. */
  simulate?: PaymentSimulation;
}

/** What a provider tells us about a payment. No vendor payload or card data (DATA-MODEL.md §4). */
export type PaymentOutcome =
  | { status: 'completed'; providerRef: string }
  | { status: 'requires_action'; providerRef: string; clientData: Record<string, string> }
  | { status: 'failed'; providerRef?: string; reason: string };

export interface WebhookEvent {
  eventId: string;
  providerRef: string;
  outcome: 'completed' | 'failed';
  reason?: string;
}

export interface RefundResult {
  status: 'refunded' | 'refund_pending';
}

/** Our interface for taking money. One adapter per gateway; the checkout service knows only this. */
export interface PaymentProvider {
  readonly id: string;
  readonly label: string;
  supports(where: { country: string; currency: string }): boolean;
  createPayment(request: PaymentRequest): Promise<PaymentOutcome>;
  /** Checks the signature on the raw body. Throws when it is wrong; returns null for events we ignore. */
  parseWebhook(rawBody: Buffer, headers: Record<string, string | undefined>): WebhookEvent | null;
  refund(providerRef: string, amountMinor: number): Promise<RefundResult>;
}
