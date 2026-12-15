import type { OrderStatus } from '@playpeak/shared';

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
  lineTotalMinor: number;
  /** Set only while the game is still in the shop. */
  slug: string | null;
}

export interface OrderData extends OrderSummaryData {
  items: OrderLineData[];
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
}
