'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@/features/auth/use-session';
import { CART_CHANGED } from './cart-events';
import type { ApiResult } from '@/lib/api/browser-request';
import { readCartCount, readCart } from './cart-requests';
import type { CartData } from './cart-types';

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

let inFlight: Promise<ApiResult<CartData>> | null = null;

/** Two parts of one page asking for the cart at the same moment share one request. */
function readCartOnce(): Promise<ApiResult<CartData>> {
  inFlight ??= readCart().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

/** The signed-in shopper's cart as the shop prices it, or `null` while unknown, signed out or on an error. */
export function useCartData(): CartData | null {
  const session = useSession();
  const [cart, setCart] = useState<CartData | null>(null);
  const signedIn = session.status === 'signed-in';

  const load = useCallback(() => {
    readCartOnce().then((result) => setCart(result.ok ? result.data : null));
  }, []);

  useEffect(() => {
    if (!signedIn) return setCart(null);
    load();
    window.addEventListener(CART_CHANGED, load);
    return () => window.removeEventListener(CART_CHANGED, load);
  }, [signedIn, load]);

  return cart;
}

/** How many of one game are in the cart, for "already in your cart" on the product page. */
export function useCartQuantity(productId: string): number | null {
  const cart = useCartData();
  if (!cart) return null;
  return cart.items.find((line) => line.productId === productId)?.quantity ?? 0;
}
