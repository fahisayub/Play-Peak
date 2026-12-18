import type { DealCopy, GiftWrapCopy, OrderStatus } from '@playpeak/shared';
import type { OrderRecord, OrderSummaryRecord } from './order.repository';

export interface OrderSummaryView {
  id: string;
  orderNumber: string;
  createdAt: string;
  totalMinor: number;
  currency: string;
  status: OrderStatus;
}

export interface OrderLineView {
  productId: string;
  name: string;
  priceMinor: number;
  quantity: number;
  /** Price times quantity, before any deal. */
  lineTotalMinor: number;
  /** What the deal took off this line. 0 when none. */
  discountMinor: number;
  /** Set only while the game is still in the shop, so the order page can link to it. */
  slug: string | null;
}

export interface OrderView extends OrderSummaryView {
  items: OrderLineView[];
  /** The lines' total before any deal; `totalMinor` is what was paid. */
  subtotalMinor: number;
  discountMinor: number;
  deals: DealCopy[];
  /** The wrap and message paid for, or null. `totalMinor` includes the wrap. */
  giftWrap: GiftWrapCopy | null;
  address: OrderRecord['address'];
  statusHistory: { status: OrderStatus; at: string }[];
  /** How it was paid (`upi`, `card`, …) when the provider told us, otherwise null. */
  paymentMethod: string | null;
  /** After a cancel: whether the money is on its way back or already returned. Otherwise null. */
  refund: { status: 'pending' | 'refunded' } | null;
}

export const toSummaryView = (order: OrderSummaryRecord): OrderSummaryView => ({
  id: order.id,
  orderNumber: order.orderNumber,
  createdAt: order.createdAt.toISOString(),
  totalMinor: order.totalMinor,
  currency: order.currency,
  status: order.status,
});

/** `slugs` holds the slug of every game that can still be opened. */
export function toOrderView(order: OrderRecord, slugs: ReadonlyMap<string, string>): OrderView {
  return {
    ...toSummaryView(order),
    items: order.items.map((line) => ({
      productId: line.productId,
      name: line.name,
      priceMinor: line.priceMinor,
      quantity: line.quantity,
      lineTotalMinor: line.priceMinor * line.quantity,
      discountMinor: line.discountMinor,
      slug: slugs.get(line.productId) ?? null,
    })),
    subtotalMinor: order.subtotalMinor,
    discountMinor: order.discountMinor,
    deals: order.deals,
    giftWrap: order.giftWrap,
    address: order.address,
    statusHistory: order.statusHistory.map(({ status, at }) => ({ status, at: at.toISOString() })),
    paymentMethod: order.paymentMethod ?? null,
    refund: null,
  };
}
