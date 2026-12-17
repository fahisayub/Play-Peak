'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { track } from '@/lib/analytics/analytics-runtime';
import { logInAddress } from '@/features/auth/safe-next';
import { useSession } from '@/features/auth/use-session';
import { setCartQuantity } from '@/features/cart/cart-requests';
import { dealOf } from '@/features/cart/use-cart-actions';
import { addedMessage } from '@/features/deal/deal-copy';

/**
 * "Add to cart" for one game. A visitor is sent to log in and comes back to the product page (CAT-4);
 * a signed-in shopper adds `chosen` more on top of what is already in the cart.
 */
export function useAddToCart(productId: string, slug: string) {
  const [adding, setAdding] = useState(false);
  const router = useRouter();
  const session = useSession();

  async function add(inCart: number, chosen: number): Promise<boolean> {
    if (session.status === 'signed-out') {
      router.push(logInAddress(`/products/${slug}`));
      return false;
    }
    setAdding(true);
    const result = await setCartQuantity(productId, inCart + chosen);
    setAdding(false);
    toast(result.ok ? addedMessage(dealOf(result.data), result.data.currency) : result.message);
    if (result.ok) track({ name: 'add_to_cart', product: slug, quantity: chosen });
    return result.ok;
  }

  return { add, adding, status: session.status };
}
