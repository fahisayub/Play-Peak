import type { DealCopy, GiftWrapCopy, OrderStatus } from '@playpeak/shared';
import type { TransactionHandle } from '../../platform/database/database.port';

export interface OrderLineRecord {
  productId: string;
  sku: string;
  name: string;
  priceMinor: number;
  quantity: number;
  /** What a deal took off this line. 0 when none. */
  discountMinor: number;
}

/** What was charged: `totalMinor` is the subtotal, less the discount, plus any gift wrap. */
export interface OrderPricing {
  subtotalMinor: number;
  discountMinor: number;
  deals: DealCopy[];
  /** The wrap and message the shopper paid for, or null. */
  giftWrap: GiftWrapCopy | null;
}

export interface OrderAddressRecord {
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string;
  pin: string;
  country: string;
}

export interface NewOrder extends OrderPricing {
  orderNumber: string;
  userId: string;
  items: OrderLineRecord[];
  totalMinor: number;
  currency: string;
  address: OrderAddressRecord;
  paymentId: string;
  paymentResult: { provider: string; providerRef?: string; method?: string; outcome: string };
  idempotencyKey: string;
  placedAt: Date;
}

export interface OrderRecord extends OrderPricing {
  id: string;
  orderNumber: string;
  userId: string;
  items: OrderLineRecord[];
  totalMinor: number;
  currency: string;
  address: OrderAddressRecord;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; at: Date }[];
  paymentId: string;
  /** How it was paid (`upi`, `card`, …), when the provider told us. */
  paymentMethod?: string;
  createdAt: Date;
}

export interface OrderSummaryRecord {
  id: string;
  orderNumber: string;
  createdAt: Date;
  totalMinor: number;
  currency: string;
  status: OrderStatus;
}

export interface OrderRepository {
  /** Creates the order with its first history entry (Placed), inside the checkout transaction. */
  create(order: NewOrder, tx: TransactionHandle): Promise<OrderRecord>;
  findByPaymentId(paymentId: string): Promise<OrderRecord | null>;
  /** The owner's order, or null: someone else's order looks the same as one that does not exist (ORD-1). */
  findOwned(userId: string, id: string): Promise<OrderRecord | null>;
  /** Newest first. */
  listOwned(
    userId: string,
    paging: { page: number; pageSize: number },
  ): Promise<{ items: OrderSummaryRecord[]; total: number }>;
  /** The id of one of this person's Delivered orders that contains the product, or null (REV-1). */
  findDeliveredOrderId(userId: string, productId: string): Promise<string | null>;
  /** Cancels only an order that is still Placed. Returns it to the one call that changed it, otherwise null. */
  cancelIfPlaced(
    which: { userId: string; id: string; at: Date },
    tx: TransactionHandle,
  ): Promise<OrderRecord | null>;
}
