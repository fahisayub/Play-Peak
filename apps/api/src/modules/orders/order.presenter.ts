import type { OrderStatus } from '@playpeak/shared';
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
  lineTotalMinor: number;
  /** Set only while the game is still in the shop, so the order page can link to it. */
  slug: string | null;
}

export interface OrderView extends OrderSummaryView {
  items: OrderLineView[];
  address: OrderRecord['address'];
  statusHistory: { status: OrderStatus; at: string }[];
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
      slug: slugs.get(line.productId) ?? null,
    })),
    address: order.address,
    statusHistory: order.statusHistory.map(({ status, at }) => ({ status, at: at.toISOString() })),
  };
}
