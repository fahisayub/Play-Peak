'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { CART_LIMITS } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import { logInAddress } from '@/features/auth/safe-next';
import { useSession } from '@/features/auth/use-session';
import { isLowStock } from './catalogue-format';
import { QuantityStepper } from './quantity-stepper';

interface BuyBoxProps {
  slug: string;
  inStock: boolean;
  stock: number;
}

/**
 * Quantity and "Add to cart". A visitor is sent to log in and comes back here (CAT-4). The cart itself is
 * built in Phase 4, so a signed-in shopper is told it is on its way instead of silently getting nothing.
 */
export function BuyBox({ slug, inStock, stock }: BuyBoxProps) {
  const [quantity, setQuantity] = useState(1);
  const router = useRouter();
  const session = useSession();
  const most = Math.min(stock, CART_LIMITS.quantity);

  function add() {
    if (session.status === 'signed-out') return router.push(logInAddress(`/products/${slug}`));
    toast('The cart opens in the next update. Nothing was added.');
  }

  return (
    <div className="flex flex-col gap-3">
      {inStock && isLowStock(stock) ? (
        <p className="font-semibold text-red">Only {stock} left</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        {inStock ? <QuantityStepper value={quantity} max={most} onChange={setQuantity} /> : null}
        <Button
          type="button"
          variant="primary"
          className="min-w-[200px] flex-1"
          disabled={!inStock}
          onClick={add}
        >
          {inStock ? 'Add to cart' : 'Out of stock'}
        </Button>
      </div>
      {inStock && session.status === 'signed-out' ? (
        <p className="text-[15px] text-ink-soft">You will be asked to log in first.</p>
      ) : null}
      {inStock && quantity >= CART_LIMITS.quantity ? (
        <p className="text-[15px] text-ink-soft">
          You can buy up to {CART_LIMITS.quantity} of one game.
        </p>
      ) : null}
    </div>
  );
}
