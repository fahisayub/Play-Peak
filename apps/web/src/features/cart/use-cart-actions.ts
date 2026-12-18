'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { CART_LIMITS, type DealStatus } from '@playpeak/shared';
import { track } from '@/lib/analytics/analytics-runtime';
import type { ApiResult } from '@/lib/api/browser-request';
import { clearCart, readCart, removeFromCart, setCartQuantity } from './cart-requests';
import type { CartData, CartLineData } from './cart-types';

/** The most of one game this line can hold right now. */
export const mostFor = (line: CartLineData): number => Math.min(line.stock, CART_LIMITS.quantity);

/** The bundle deal is the only deal for now; the list is for the day there are more (spec 003, BUN-14). */
export const dealOf = (cart: CartData): DealStatus | undefined => cart.deals[0];

/** A short summary of the lines, so anything built from the cart can tell when the cart changed. */
export const cartSignature = (cart: CartData): string =>
  cart.items.map((line) => `${line.productId}:${line.quantity}`).join(',');

/**
 * Lines whose price or stock changed and that the shopper can accept as they now are. Unavailable lines must be
 * removed instead, and a game someone else is paying for can only be waited for.
 */
export const needsReview = (line: CartLineData): boolean =>
  mostFor(line) > 0 &&
  line.problems.some((problem) => problem === 'PRICE_CHANGED' || problem === 'NOT_ENOUGH_STOCK');

/**
 * Accepting a changed price asks for the same quantity again, which records the price as seen (docs/ARCHITECTURE.md §6).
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

/** The message after a removal, with a way to put the game back. */
function toastRemoved(line: CartLineData, undo: () => void): void {
  toast(`Removed ${line.name}.`, { action: { label: 'Undo', onClick: undo } });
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
    toastRemoved(line, () => void changeQuantity(line, line.quantity));
  }

  async function addGame(productId: string, slug: string) {
    const added = await run(productId, () => setCartQuantity(productId, 1));
    if (added) track({ name: 'deal_suggestion_added', product: slug });
    return added;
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
    addGame,
    acceptChanges,
    clear: () => run('all', clearCart),
  };
}
