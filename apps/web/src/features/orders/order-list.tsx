import Link from 'next/link';
import { formatDate, formatMinor } from '@playpeak/shared';
import { STATUS_LABEL } from './order-status';
import type { OrderSummaryData } from './order-types';

/** Newest first: number, date, total and status; each row opens the order (docs/SCREENS.md, Order history). */
export function OrderList({ orders }: { orders: OrderSummaryData[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {orders.map((order) => (
        <li key={order.id}>
          <Link
            href={`/orders/${order.id}`}
            className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-card border border-rule bg-card p-4 text-ink no-underline hover:border-ink"
          >
            <span>
              <span className="block font-heading text-xl font-bold">{order.orderNumber}</span>
              <span className="text-[0.9375rem] text-ink-soft">
                {formatDate(order.createdAt, { withTime: false })}
              </span>
            </span>
            <span className="font-semibold tabular-nums">
              {formatMinor(order.totalMinor, order.currency)}
            </span>
            <span className="rounded-full border border-rule bg-paper-2 px-3 py-1 text-[0.9375rem] font-semibold">
              {STATUS_LABEL[order.status]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
