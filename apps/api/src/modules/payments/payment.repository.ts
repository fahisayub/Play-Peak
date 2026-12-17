import type { DealCopy, GiftWrapCopy, PaymentStatus } from '@playpeak/shared';
import type { TransactionHandle } from '../../platform/database/database.port';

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
  status: PaymentStatus;
  failureReason?: string;
}

export interface WebhookRecord {
  provider: string;
  eventId: string;
  paymentId: string;
}

export interface PaymentRepository {
  /**
   * Saves a new pending payment, or returns the one already saved for this person and key (`created: false`),
   * so a repeated click can never make two payments.
   */
  createOrFind(payment: NewPayment): Promise<{ payment: PaymentRecord; created: boolean }>;
  findByKey(userId: string, idempotencyKey: string): Promise<PaymentRecord | null>;
  findOwned(userId: string, id: string): Promise<PaymentRecord | null>;
  findById(id: string): Promise<PaymentRecord | null>;
  findByProviderRef(provider: string, providerRef: string): Promise<PaymentRecord | null>;
  setProviderRef(id: string, providerRef: string): Promise<void>;
  /** Only a payment that is still pending can fail; returns whether this call changed it. */
  markFailed(id: string, reason: string, tx?: TransactionHandle): Promise<boolean>;
  /** Moves a pending payment to completed. Returns the payment only to the one call that moved it. */
  claimCompleted(id: string, tx: TransactionHandle): Promise<PaymentRecord | null>;
  /** Pending to refund_pending, then to refunded. Each returns whether this call changed it. */
  markRefundPending(id: string): Promise<boolean>;
  markRefunded(id: string): Promise<boolean>;
  listRefundPending(limit: number): Promise<PaymentRecord[]>;
  /** Records a webhook event inside the transaction that acts on it. Returns false when it was recorded before. */
  recordEvent(event: WebhookRecord, tx: TransactionHandle): Promise<boolean>;
}
