'use client';

import { useCartData } from '@/features/cart/use-cart-count';
import { productNote } from './deal-copy';
import { DealPeaks } from './deal-peaks';

/**
 * One calm line under a board game's price. It starts as the offer and, for a signed-in shopper, turns into
 * what buying this game with the one already in the cart would save (spec 003). The cart screen holds the real figure.
 */
export function ProductDealNote({
  productId,
  priceMinor,
}: {
  productId: string;
  priceMinor: number;
}) {
  const note = productNote(useCartData(), { id: productId, priceMinor });
  return (
    <p className="flex items-center gap-3 rounded-field bg-yellow-tint px-3 py-2">
      <DealPeaks filled={1} tone="on-the-way" className="h-6 w-[44px]" />
      <span>
        <span className="font-semibold">{note.lead}</span> {note.rest}
      </span>
    </p>
  );
}
