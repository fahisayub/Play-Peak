import { formatMinor } from '@playpeak/shared';
import type { CartData } from '@/features/cart/cart-types';

/** The cart as it will be bought: each game, the line total, and the total. */
export function OrderSummary({ cart }: { cart: CartData }) {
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
            <span className="tabular-nums">{formatMinor(line.lineTotalMinor, cart.currency)}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between gap-3 border-t border-rule pt-3">
        <span className="font-semibold">Total</span>
        <span className="font-heading text-2xl font-bold tabular-nums">
          {formatMinor(cart.totalMinor, cart.currency)}
        </span>
      </p>
      <p className="text-[15px] text-ink-soft">No shipping charge.</p>
    </section>
  );
}
