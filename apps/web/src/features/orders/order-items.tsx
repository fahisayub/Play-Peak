import Link from 'next/link';
import { formatMinor } from '@playpeak/shared';
import { LineSaving } from '@/features/deal/line-saving';
import { PriceRows } from '@/features/deal/price-rows';
import type { OrderData } from './order-types';
import { TAP_LINK } from '@/lib/tap-target';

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
              {line.slug ? (
                <Link href={`/products/${line.slug}`} className={TAP_LINK}>
                  {line.name}
                </Link>
              ) : (
                line.name
              )}
              <span className="text-ink-soft">
                {' '}
                × {line.quantity} at {formatMinor(line.priceMinor, order.currency)}
              </span>
            </span>
            <span className="text-right">
              <span className="block font-semibold tabular-nums">
                {formatMinor(line.lineTotalMinor, order.currency)}
              </span>
              <LineSaving
                discountMinor={line.discountMinor}
                currency={order.currency}
                label={order.deals[0]?.label}
              />
            </span>
            {reviewLinks && order.status === 'delivered' && line.slug ? (
              <Link
                href={`/products/${line.slug}#reviews`}
                className={`${TAP_LINK} basis-full text-[0.9375rem] font-semibold`}
              >
                Write a review
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="mt-3 px-1">
        <PriceRows
          subtotalMinor={order.subtotalMinor}
          discountMinor={order.discountMinor}
          totalMinor={order.totalMinor}
          giftWrapMinor={order.giftWrap?.priceMinor ?? 0}
          currency={order.currency}
          deal={order.deals[0]}
          totalLabel="Total (no shipping charge)"
        />
      </div>
    </div>
  );
}
