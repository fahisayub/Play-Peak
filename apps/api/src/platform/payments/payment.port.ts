import type { PaymentSimulation } from './payment.types';

/** How a shopper paid, in our own words. Never a card number or a bank account. */
export type PaymentMethod = 'card' | 'upi' | 'netbanking' | 'wallet' | 'emi' | 'other';

/** Whether a provider moves real money: `demo` moves nothing at all. */
export type PaymentMode = 'demo' | 'test' | 'live';

export interface PaymentRequest {
  /** Our payment record id: the provider reference for the same payment must never change. */
  paymentId: string;
  amountMinor: number;
  currency: string;
  /** For a provider that fills in its own form for the shopper. */
  customer: { name: string; phone: string; email: string };
  /** One short line the shopper sees in a provider's window, for example "3 games". */
  description: string;
  /** Only the fake provider reads this, and only outside production. */
  simulate?: PaymentSimulation;
}

/** A payment that was already started with a provider. */
export interface StartedPayment extends Omit<PaymentRequest, 'simulate'> {
  providerRef: string;
}

/** Money a provider says it took. */
export interface Charge {
  /** The provider's id for the successful charge: what a refund is made against. */
  providerPaymentRef: string;
  method: PaymentMethod;
  amountMinor: number;
  currency: string;
}

/** What a provider tells us about a payment. No vendor payload or card data (docs/DATA-MODEL.md §4). */
export type PaymentOutcome =
  | { status: 'completed'; providerRef: string }
  | { status: 'requires_action'; providerRef: string; clientData: Record<string, string> }
  | { status: 'failed'; providerRef?: string; reason: string };

/** Where a started payment stands, asked of the provider directly. */
export type CheckResult =
  { state: 'paid'; charge: Charge } | { state: 'open' } | { state: 'closed'; reason: string };

interface EventBase {
  eventId: string;
  /** When the provider says it happened, if it says. */
  at?: Date;
}

/** Something a provider told us by webhook, already checked and put into our words. */
export type WebhookEvent =
  | (EventBase & { kind: 'paid'; providerRef: string; charge?: Charge })
  | (EventBase & { kind: 'failed'; providerRef: string; reason: string })
  /** Something changed that only a direct question can settle. */
  | (EventBase & { kind: 'recheck'; providerRef: string })
  | (EventBase & {
      kind: 'refund';
      providerPaymentRef: string;
      refundRef: string;
      outcome: 'processed' | 'failed';
    });

export interface RefundRequest {
  providerRef: string;
  /** Missing only for providers that have no separate charge id. */
  providerPaymentRef?: string;
  amountMinor: number;
  /** The same key for every try at this one refund, so a retry can never pay back twice. */
  idempotencyKey: string;
}

export interface RefundResult {
  status: 'refunded' | 'refund_pending';
  refundRef?: string;
}

/** Thrown by `verifyReturn` when what the browser brought back does not belong to the payment. */
export class PaymentProofError extends Error {}

/** Our interface for taking money. One adapter per gateway; the checkout service knows only this. */
export interface PaymentProvider {
  readonly id: string;
  readonly label: string;
  readonly mode: PaymentMode;
  supports(where: { country: string; currency: string }): boolean;
  createPayment(request: PaymentRequest): Promise<PaymentOutcome>;
  /** Public, browser-safe data to open the payment step again, or null when there is no step to reopen. */
  resume(payment: StartedPayment): Promise<Record<string, string> | null>;
  /**
   * Asks the provider where the payment stands. With `capture`, money the bank has only set aside is taken
   * first; without it nothing is changed, which is what a payment we already closed needs.
   */
  check(payment: StartedPayment, options: { capture: boolean }): Promise<CheckResult>;
  /**
   * Checks what the shopper's browser brought back, then asks the provider. Throws `PaymentProofError` when the
   * proof is not for this payment. The browser is never believed on its own.
   */
  verifyReturn(
    payment: StartedPayment,
    proof: Record<string, string>,
    options: { capture: boolean },
  ): Promise<CheckResult>;
  /** Checks the signature on the raw body. Throws when it is wrong; returns null for events we ignore. */
  parseWebhook(rawBody: Buffer, headers: Record<string, string | undefined>): WebhookEvent | null;
  refund(request: RefundRequest): Promise<RefundResult>;
}
