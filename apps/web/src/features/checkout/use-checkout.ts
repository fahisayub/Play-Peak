'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { announceCartChange } from '@/features/cart/cart-events';
import { placeOrder } from './checkout-requests';
import type { PaymentChoice } from './checkout-types';

/** The cart changed or something sold out: the shopper must go back to the cart (SCREENS.md, Checkout). */
const CART_CODES = new Set(['CART_CHANGED', 'OUT_OF_STOCK', 'PRODUCT_UNAVAILABLE']);

export interface CheckoutFailure {
  message: string;
  /** True when the cart needs another look before paying again. */
  backToCart: boolean;
}

/**
 * Sends the order and follows the answer. One idempotency key is kept for the attempt, so a double click or a
 * retry after a lost connection returns the first result; after a definite failure a new key starts a new attempt.
 */
export function useCheckout() {
  const router = useRouter();
  const key = useRef(crypto.randomUUID());
  const [paying, setPaying] = useState(false);
  const [failure, setFailure] = useState<CheckoutFailure | null>(null);

  async function pay(addressId: string, payment: PaymentChoice) {
    if (paying) return;
    setPaying(true);
    setFailure(null);
    const result = await placeOrder({ addressId, idempotencyKey: key.current, payment });
    if (result.ok) {
      announceCartChange();
      const next =
        result.data.status === 'completed'
          ? `/checkout/confirmation/${result.data.order.id}`
          : `/checkout/processing/${result.data.paymentId}`;
      return router.push(next);
    }
    // A lost connection keeps the key; anything the server answered starts afresh.
    if (result.status !== 0) key.current = crypto.randomUUID();
    setFailure({ message: result.message, backToCart: CART_CODES.has(result.code) });
    setPaying(false);
  }

  return { paying, failure, pay };
}
