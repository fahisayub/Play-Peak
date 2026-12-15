'use client';

import { InlineError } from '@/components/inline-error';
import { EmptyState } from '@/components/empty-state';
import { CartLine } from './cart-line';
import { CartReviewBanner } from './cart-review-banner';
import { CartSummary } from './cart-summary';
import type { CartData } from './cart-types';
import { needsReview, useCartActions } from './use-cart-actions';

/** The cart page: the lines, a review banner when something changed, and the total (SCREENS.md, Cart). */
export function CartScreen({ initial }: { initial: CartData }) {
  const { cart, busy, error, changeQuantity, remove, acceptChanges, clear } =
    useCartActions(initial);

  if (cart.items.length === 0) {
    return (
      <EmptyState
        message="Your cart is empty."
        action={{ label: 'Browse games', href: '/products' }}
      />
    );
  }
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-4">
        {error ? <InlineError message={error} /> : null}
        {cart.items.some(needsReview) ? (
          <CartReviewBanner busy={busy === 'all'} onAccept={acceptChanges} />
        ) : null}
        <ul className="flex flex-col gap-4">
          {cart.items.map((line) => (
            <CartLine
              key={line.productId}
              line={line}
              currency={cart.currency}
              busy={busy === line.productId || busy === 'all'}
              onQuantity={(quantity) => void changeQuantity(line, quantity)}
              onRemove={() => void remove(line)}
            />
          ))}
        </ul>
      </div>
      <CartSummary cart={cart} busy={busy !== null} onClear={clear} />
    </div>
  );
}
