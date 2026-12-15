'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@/features/auth/use-session';
import { CART_CHANGED } from './cart-events';
import { readCartCount, readCart } from './cart-requests';

/** How many games are in the signed-in shopper's cart, or `null` while unknown or signed out. */
export function useCartCount(): number | null {
  const session = useSession();
  const [count, setCount] = useState<number | null>(null);
  const signedIn = session.status === 'signed-in';

  const load = useCallback(() => {
    readCartCount().then((result) => setCount(result.ok ? result.data.count : null));
  }, []);

  useEffect(() => {
    if (!signedIn) return setCount(null);
    load();
    window.addEventListener(CART_CHANGED, load);
    return () => window.removeEventListener(CART_CHANGED, load);
  }, [signedIn, load]);

  return count;
}

/** How many of one game are in the cart, for "already in your cart" on the product page. */
export function useCartQuantity(productId: string): number | null {
  const session = useSession();
  const [quantity, setQuantity] = useState<number | null>(null);
  const signedIn = session.status === 'signed-in';

  const load = useCallback(() => {
    readCart().then((result) => {
      if (!result.ok) return setQuantity(null);
      setQuantity(result.data.items.find((line) => line.productId === productId)?.quantity ?? 0);
    });
  }, [productId]);

  useEffect(() => {
    if (!signedIn) return setQuantity(null);
    load();
    window.addEventListener(CART_CHANGED, load);
    return () => window.removeEventListener(CART_CHANGED, load);
  }, [signedIn, load]);

  return quantity;
}
