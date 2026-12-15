'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatMinor } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import type { CartData } from './cart-types';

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
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">Total</span>
        <span className="font-heading text-3xl font-bold tabular-nums">
          {formatMinor(cart.totalMinor, cart.currency)}
        </span>
      </p>
      <p className="text-[15px] text-ink-soft">No shipping charge.</p>
      {cart.canCheckout ? (
        <Button asChild variant="primary">
          <Link href="/checkout">Check out</Link>
        </Button>
      ) : (
        <>
          <Button type="button" variant="primary" disabled>
            Check out
          </Button>
          <p className="text-[15px] text-ink-soft">Fix the games marked above to check out.</p>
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
