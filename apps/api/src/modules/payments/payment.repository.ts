import type { DealCopy, GiftWrapCopy, PaymentStatus } from '@playpeak/shared';
import type { TransactionHandle } from '../../platform/database/database.port';
import type { Charge, PaymentMethod } from '../../platform/payments/payment.port';

/** Why money is owed back. Each can happen from one status only (spec 007, payment states). */
export type RefundReason = 'stock' | 'cancelled' | 'late_payment';

/** One line of the timeline staff see. */
export interface PaymentHistoryEntry {
  event:
    | 'started'
    | 'paid'
    | 'failed'
    | 'refund_due'
    | 'refunded'
    | 'refund_failed'
    | 'refunded_outside'
    | 'checked'
    | 'refund_retried';
  at: Date;
  /** The member of staff who did it. Missing when it was the shopper or the system. */
  by?: string;
  note?: string;
}

export interface RefundDue {
  reason: RefundReason;
  /** For money that arrived after we had closed the payment: what there is to give back. */
  charge?: Charge;
  by?: string;
  note?: string;
}

export interface PaymentLine {
  productId: string;
  sku: string;
  name: string;
  priceMinor: number;
  quantity: number;
  /** What a deal took off this line. 0 when none. */
  discountMinor: number;
}

export interface PaymentAddress {
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string;
  pin: string;
  country: string;
}

export interface NewPayment {
  userId: string;
  provider: string;
  /** What is to be paid: the subtotal, less the discount, plus any gift wrap. */
  amountMinor: number;
  subtotalMinor: number;
  discountMinor: number;
  deals: DealCopy[];
  /** The wrap and message the shopper chose, or null. */
  giftWrap: GiftWrapCopy | null;
  currency: string;
  items: PaymentLine[];
  address: PaymentAddress;
  idempotencyKey: string;
}

export interface PaymentRecord extends NewPayment {
  id: string;
  providerRef?: string;
  providerPaymentRef?: string;
  method?: PaymentMethod;
  status: PaymentStatus;
  failureReason?: string;
  refundRef?: string;
  refundReason?: RefundReason;
  refundedAt?: Date;
  history: PaymentHistoryEntry[];
  createdAt: Date;
}

export interface WebhookRecord {
  provider: string;
  eventId: string;
  paymentId: string;
}

export interface PaymentRepository {
  /**
   * Saves a new pending payment inside the caller's transaction. Fails when this person already has a payment
   * with the same key, so a repeated click can never make two.
   */
  create(payment: NewPayment, tx: TransactionHandle): Promise<PaymentRecord>;
  findByKey(userId: string, idempotencyKey: string): Promise<PaymentRecord | null>;
  findOwned(userId: string, id: string): Promise<PaymentRecord | null>;
  findById(id: string): Promise<PaymentRecord | null>;
  /** The shopper's one payment that is still waiting, if they have one. */
  /** Payments still waiting that were started before `before`, oldest first. */
  listPendingBefore(before: Date, limit: number): Promise<PaymentRecord[]>;
  findPending(userId: string): Promise<PaymentRecord | null>;
  findByProviderRef(provider: string, providerRef: string): Promise<PaymentRecord | null>;
  findByProviderPaymentRef(provider: string, ref: string): Promise<PaymentRecord | null>;
  setProviderRef(id: string, providerRef: string): Promise<void>;
  /** Keeps the charge a provider named for a payment that will not become an order, so it can be refunded. */
  setCharge(id: string, charge: Charge): Promise<void>;
  /** Only a payment that is still pending can fail; returns whether this call changed it. */
  markFailed(id: string, reason: string, tx?: TransactionHandle): Promise<boolean>;
  /**
   * Moves a pending payment to completed, keeping the charge when the provider named one. Returns the payment
   * only to the one call that moved it.
   */
  claimCompleted(
    id: string,
    charge: Charge | undefined,
    tx: TransactionHandle,
  ): Promise<PaymentRecord | null>;
  /**
   * Marks the money as owed back: from pending when the stock is gone, from completed when the order is
   * cancelled, from failed when money arrived late. Returns whether this call changed it.
   */
  markRefundDue(id: string, due: RefundDue, tx?: TransactionHandle): Promise<boolean>;
  /** From refund_pending to refunded. Returns whether this call changed it. */
  markRefunded(id: string, refundRef?: string): Promise<boolean>;
  /** Adds a line to the timeline without changing the status. */
  addHistory(
    id: string,
    entry: Omit<PaymentHistoryEntry, 'at'>,
    tx?: TransactionHandle,
  ): Promise<void>;
  /** True for the one caller that may ask the provider about this pending payment now. */
  claimCheck(id: string, now: Date, minGapMs: number): Promise<boolean>;
  listRefundPending(limit: number): Promise<PaymentRecord[]>;
  /** Records a webhook event inside the transaction that acts on it. Returns false when it was recorded before. */
  recordEvent(event: WebhookRecord, tx: TransactionHandle): Promise<boolean>;
}
