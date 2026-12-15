import type { OrderStatus } from '@playpeak/shared';
import type { OrderData } from './order-types';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Placed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const ROAD: OrderStatus[] = ['placed', 'packed', 'shipped', 'delivered'];

export interface TimelineStep {
  status: OrderStatus;
  label: string;
  /** When the order reached this step, or `null` if it has not yet. */
  at: string | null;
}

/** The steps an order goes through. A cancelled order stops where it was and ends with "Cancelled". */
export function timelineFor(order: Pick<OrderData, 'status' | 'statusHistory'>): TimelineStep[] {
  const reached = new Map(order.statusHistory.map((entry) => [entry.status, entry.at]));
  const steps = order.status === 'cancelled' ? ['placed', 'cancelled'] : ROAD;
  return (steps as OrderStatus[]).map((status) => ({
    status,
    label: STATUS_LABEL[status],
    at: reached.get(status) ?? null,
  }));
}
