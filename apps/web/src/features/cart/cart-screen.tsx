'use client';

import { useEffect } from 'react';
import { InlineError } from '@/components/inline-error';
import { EmptyState } from '@/components/empty-state';
import { DealSection } from '@/features/deal/deal-section';
import { useDealEnded } from '@/features/deal/use-deal-ended';
import { useSuggestions } from '@/features/deal/use-suggestions';
import { track } from '@/lib/analytics/analytics-runtime';
import { CartLine } from './cart-line';
import { CartReviewBanner } from './cart-review-banner';
import { CartSummary } from './cart-summary';
import type { CartData } from './cart-types';
import { cartSignature, dealOf, needsReview, useCartActions } from './use-cart-actions';

/** The cart page: the lines, a review banner when something changed, and the total (docs/SCREENS.md, Cart). */
export function CartScreen({ initial }: { initial: CartData }) {
  const { cart, busy, error, changeQuantity, remove, addGame, acceptChanges, clear } =
    useCartActions(initial);
  const deal = dealOf(cart);
  const promptWanted = deal?.applied === false && deal.eligibleUnits === 1;
  const suggestions = useSuggestions(promptWanted, cartSignature(cart));
  const ended = useDealEnded(deal?.applied ?? false);
  useEffect(() => {
    if (promptWanted) track({ name: 'deal_prompt_shown', deal: deal?.id ?? '' });
  }, [promptWanted, deal?.id]);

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
        <DealSection
          deal={deal}
          suggestions={suggestions}
          currency={cart.currency}
          addingId={busy !== 'all' ? busy : null}
          busy={busy !== null}
          ended={ended}
          onAdd={(suggestion) => void addGame(suggestion.id, suggestion.slug)}
        />
      </div>
      <CartSummary cart={cart} busy={busy !== null} onClear={clear} />
    </div>
  );
}
