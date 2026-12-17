'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { PriceRows } from '@/features/deal/price-rows';
import { GIFT_CART_NOTE } from '@/features/gift/gift-copy';
import type { CartData } from './cart-types';
import { dealOf } from './use-cart-actions';

interface CartSummaryProps {
  cart: CartData;
  busy: boolean;
  onClear: () => Promise<boolean>;
}

/** The total, the one primary action, and "Clear cart" behind a confirm. */
export function CartSummary({ cart, busy, onClear }: CartSummaryProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <aside className="flex flex-col gap-4 rounded-card border border-rule bg-card p-5 lg:sticky lg:top-4 lg:self-start">
      <PriceRows
        subtotalMinor={cart.subtotalMinor}
        discountMinor={cart.discountMinor}
        totalMinor={cart.totalMinor}
        currency={cart.currency}
        deal={dealOf(cart)}
        size="large"
      />
      <p className="text-[0.9375rem] text-ink-soft">No shipping charge.</p>
      <p className="text-[0.9375rem] text-ink-soft">{GIFT_CART_NOTE}</p>
      {cart.canCheckout ? (
        <Button asChild variant="primary">
          <Link href="/checkout">Check out</Link>
        </Button>
      ) : (
        <>
          <Button type="button" variant="primary" disabled>
            Check out
          </Button>
          <p className="text-[0.9375rem] text-ink-soft">Fix the games marked above to check out.</p>
        </>
      )}
      <Button
        type="button"
        variant="ghost"
        size="small"
        onClick={() => setConfirming(true)}
        disabled={busy}
      >
        Clear cart
      </Button>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogTitle>Clear your cart?</DialogTitle>
          <DialogDescription>Every game will be removed from your cart.</DialogDescription>
          <DialogActions>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                Keep my cart
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                await onClear();
                setConfirming(false);
              }}
            >
              Clear cart
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </aside>
  );
}
