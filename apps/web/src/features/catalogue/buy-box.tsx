'use client';

import { useState } from 'react';
import { CART_LIMITS } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import { useCartQuantity } from '@/features/cart/use-cart-count';
import { BuyBoxNotes } from './buy-box-notes';
import { isLowStock } from './catalogue-format';
import { QuantityStepper } from './quantity-stepper';
import { useAddToCart } from './use-add-to-cart';

interface BuyBoxProps {
  productId: string;
  slug: string;
  inStock: boolean;
  stock: number;
}

/**
 * Quantity and "Add to cart". A game already in the cart shows how many, with a link to the cart
 * (docs/SCREENS.md, Product page); the quantity chosen is added on top, up to the stock and the limit per game.
 */
export function BuyBox({ productId, slug, inStock, stock }: BuyBoxProps) {
  const [quantity, setQuantity] = useState(1);
  const { add, adding, status } = useAddToCart(productId, slug);
  const inCart = useCartQuantity(productId) ?? 0;
  const most = Math.min(stock, CART_LIMITS.quantity);
  const room = Math.max(most - inCart, 0);
  const chosen = Math.min(quantity, Math.max(room, 1));

  return (
    <div className="flex flex-col gap-3">
      {inStock && isLowStock(stock) ? (
        <p className="font-semibold text-red">Only {stock} left</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        {inStock && room > 0 ? (
          <QuantityStepper value={chosen} max={room} onChange={setQuantity} />
        ) : null}
        <Button
          type="button"
          variant="primary"
          className="min-w-[200px] flex-1"
          disabled={!inStock || room < 1 || status === 'loading'}
          loading={adding}
          onClick={async () => (await add(inCart, chosen)) && setQuantity(1)}
        >
          {inStock ? 'Add to cart' : 'Out of stock'}
        </Button>
      </div>
      <BuyBoxNotes
        inStock={inStock}
        signedOut={status === 'signed-out'}
        inCart={inCart}
        room={room}
        atMost={chosen >= most}
      />
    </div>
  );
}
