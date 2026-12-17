'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { announceCartChange } from '@/features/cart/cart-events';
import type { CartData } from '@/features/cart/cart-types';
import { giftFeeMinor, giftRequest, type GiftChoice } from '@/features/gift/gift-types';
import { track } from '@/lib/analytics/analytics-runtime';
import { placeOrder } from './checkout-requests';
import type { PaymentChoice } from './checkout-types';

/** The cart changed or something sold out: the shopper must go back to the cart (SCREENS.md, Checkout). */
const CART_CODES = new Set([
  'CART_CHANGED',
  'OUT_OF_STOCK',
  'STOCK_RESERVED',
  'PRODUCT_UNAVAILABLE',
]);

interface PayInput {
  addressId: string;
  payment: PaymentChoice;
  cart: CartData;
  gift: GiftChoice;
}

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

  /** `cart` is the cart as the shopper saw it: its total, plus any wrap, is sent so the shop can refuse if it moved. */
  async function pay({ addressId, payment, cart, gift }: PayInput) {
    if (paying) return;
    setPaying(true);
    setFailure(null);
    const expectedTotalMinor = cart.totalMinor + giftFeeMinor(gift);
    const result = await placeOrder({
      addressId,
      expectedTotalMinor,
      idempotencyKey: key.current,
      payment,
      gift: giftRequest(gift),
    });
    if (result.ok) {
      announceCartChange();
      if (cart.discountMinor > 0)
        track({ name: 'deal_applied_at_checkout', deal: cart.deals[0]?.id ?? '' });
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
