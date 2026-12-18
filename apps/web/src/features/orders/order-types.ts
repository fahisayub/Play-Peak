import type { DealCopy, GiftWrapCopy, OrderStatus } from '@playpeak/shared';

export interface OrderSummaryData {
  id: string;
  orderNumber: string;
  createdAt: string;
  totalMinor: number;
  currency: string;
  status: OrderStatus;
}

export interface OrderLineData {
  productId: string;
  name: string;
  priceMinor: number;
  quantity: number;
  /** Price times quantity, before any deal. */
  lineTotalMinor: number;
  /** What the bundle deal took off this line. */
  discountMinor: number;
  /** Set only while the game is still in the shop. */
  slug: string | null;
}

export interface OrderData extends OrderSummaryData {
  items: OrderLineData[];
  /** The lines' total before any deal; `totalMinor` is what was paid. */
  subtotalMinor: number;
  discountMinor: number;
  deals: DealCopy[];
  /** The wrap and message paid for, or null. `totalMinor` includes the wrap. */
  giftWrap: GiftWrapCopy | null;
  address: {
    name: string;
    phone: string;
    line: string;
    city: string;
    state: string;
    pin: string;
    country: string;
  };
  statusHistory: { status: OrderStatus; at: string }[];
  /** How it was paid, when known. */
  paymentMethod?: string | null;
  /** After a cancel: whether the money is on its way back or already returned. */
  refund?: { status: 'pending' | 'refunded' } | null;
}
