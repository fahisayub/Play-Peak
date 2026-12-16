import Link from 'next/link';
import { formatMinor } from '@playpeak/shared';
import type { OrderData } from './order-types';

/** The items at the prices paid, and the total. A game that is still in the shop links to its page. */
export function OrderItems({
  order,
  reviewLinks = false,
}: {
  order: OrderData;
  /** The shopper's own view of a delivered order links each game to its review form. */
  reviewLinks?: boolean;
}) {
  return (
    <div>
      <ul className="divide-y divide-rule rounded-card border border-rule bg-card">
        {order.items.map((line) => (
          <li
            key={line.productId}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-4"
          >
            <span className="min-w-0 flex-1">
              {line.slug ? <Link href={`/products/${line.slug}`}>{line.name}</Link> : line.name}
              <span className="text-ink-soft">
                {' '}
                × {line.quantity} at {formatMinor(line.priceMinor, order.currency)}
              </span>
            </span>
            <span className="font-semibold tabular-nums">
              {formatMinor(line.lineTotalMinor, order.currency)}
            </span>
            {reviewLinks && order.status === 'delivered' && line.slug ? (
              <Link
                href={`/products/${line.slug}#reviews`}
                className="basis-full text-[15px] font-semibold"
              >
                Write a review
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="mt-3 flex items-baseline justify-between gap-3 px-1">
        <span className="font-semibold">Total (no shipping charge)</span>
        <span className="font-heading text-2xl font-bold tabular-nums">
          {formatMinor(order.totalMinor, order.currency)}
        </span>
      </p>
    </div>
  );
}
