'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { CART_LIMITS } from '@playpeak/shared';
import type { ApiResult } from '@/lib/api/browser-request';
import { clearCart, readCart, removeFromCart, setCartQuantity } from './cart-requests';
import type { CartData, CartLineData } from './cart-types';

/** The most of one game this line can hold right now. */
export const mostFor = (line: CartLineData): number => Math.min(line.stock, CART_LIMITS.quantity);

/** Lines whose price or stock changed and need the shopper's eye. Unavailable lines must be removed instead. */
export const needsReview = (line: CartLineData): boolean =>
  !line.problems.includes('UNAVAILABLE') && line.problems.length > 0;

/**
 * Accepting a changed price asks for the same quantity again, which records the price as seen (ARCHITECTURE.md §6).
 * Answers with the first problem, or `null` when every line was saved.
 */
async function recordSeenPrices(lines: CartLineData[]): Promise<string | null> {
  let problem: string | null = null;
  for (const line of lines) {
    const result = await setCartQuantity(line.productId, Math.min(line.quantity, mostFor(line)));
    if (!result.ok) problem ??= result.message;
  }
  return problem;
}

/** The cart screen's state and every change a shopper can make. Each change answers with the whole cart. */
export function useCartActions(initial: CartData) {
  const [cart, setCart] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function showCurrent() {
    const fresh = await readCart();
    if (fresh.ok) setCart(fresh.data);
  }

  async function run(id: string, call: () => Promise<ApiResult<CartData>>): Promise<boolean> {
    setBusy(id);
    setError(null);
    const result = await call();
    if (result.ok) setCart(result.data);
    else {
      setError(result.message);
      await showCurrent(); // so the message and the screen agree
    }
    setBusy(null);
    return result.ok;
  }

  const changeQuantity = (line: CartLineData, quantity: number) =>
    run(line.productId, () => setCartQuantity(line.productId, quantity));

  async function remove(line: CartLineData) {
    const removed = await run(line.productId, () => removeFromCart(line.productId));
    if (!removed) return;
    toast(`Removed ${line.name}.`, {
      action: {
        label: 'Undo',
        onClick: () =>
          void run(line.productId, () => setCartQuantity(line.productId, line.quantity)),
      },
    });
  }

  async function acceptChanges() {
    setBusy('all');
    setError(await recordSeenPrices(cart.items.filter(needsReview)));
    await showCurrent();
    setBusy(null);
  }

  return {
    cart,
    busy,
    error,
    changeQuantity,
    remove,
    acceptChanges,
    clear: () => run('all', clearCart),
  };
}
