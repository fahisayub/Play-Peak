import { formatMinor } from '@playpeak/shared';
import type { CartData } from '@/features/cart/cart-types';
import { dealOf } from '@/features/cart/use-cart-actions';
import { LineSaving } from '@/features/deal/line-saving';
import { PriceRows } from '@/features/deal/price-rows';

/** The cart as it will be bought: each game, the line total, any gift wrap, and the total. */
export function OrderSummary({
  cart,
  giftWrapMinor = 0,
}: {
  cart: CartData;
  giftWrapMinor?: number;
}) {
  return (
    <section
      aria-label="Order summary"
      className="flex flex-col gap-3 rounded-card border border-rule bg-card p-5"
    >
      <ul className="flex flex-col gap-2">
        {cart.items.map((line) => (
          <li key={line.productId} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0">
              {line.name} <span className="text-ink-soft">× {line.quantity}</span>
            </span>
            <span className="text-right">
              <span className="block tabular-nums">
                {formatMinor(line.lineTotalMinor, cart.currency)}
              </span>
              <LineSaving discountMinor={line.discountMinor} currency={cart.currency} />
            </span>
          </li>
        ))}
      </ul>
      <div className="border-t border-rule pt-3">
        <PriceRows
          subtotalMinor={cart.subtotalMinor}
          discountMinor={cart.discountMinor}
          totalMinor={cart.totalMinor + giftWrapMinor}
          giftWrapMinor={giftWrapMinor}
          currency={cart.currency}
          deal={dealOf(cart)}
        />
      </div>
      <p className="text-[0.9375rem] text-ink-soft">No shipping charge.</p>
    </section>
  );
}
