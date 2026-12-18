'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { announceCartChange } from '@/features/cart/cart-events';
import type { CartData } from '@/features/cart/cart-types';
import { giftFeeMinor, giftRequest, type GiftChoice } from '@/features/gift/gift-types';
import { track } from '@/lib/analytics/analytics-runtime';
import { confirmPayment, placeOrder } from './checkout-requests';
import type { PaymentChoice, PlacedData } from './checkout-types';
import { PAYMENT_LAUNCHERS } from './payment-launchers';

/** The cart changed or something sold out: the shopper must go back to the cart (docs/SCREENS.md, Checkout). */
const CART_CODES = new Set([
  'CART_CHANGED',
  'OUT_OF_STOCK',
  'STOCK_RESERVED',
  'PRODUCT_UNAVAILABLE',
]);

const CLOSED_WINDOW =
  'You closed the payment window. Nothing has been charged. Press Pay to try again.';
const NO_WINDOW =
  'We could not open the payment window. Please check your connection and try again.';

/**
 * Where the shopper goes after the order was accepted, or why they stay. A provider with a window of its own
 * (Razorpay) is opened here; whatever it brings back is only a hint, so the shop confirms it with the provider.
 */
async function nextStep(data: PlacedData): Promise<{ go: string } | { stay: string }> {
  if (data.status === 'completed') return { go: `/checkout/confirmation/${data.order.id}` };
  const processing = { go: `/checkout/processing/${data.paymentId}` };
  const launch = data.status === 'requires_action' ? PAYMENT_LAUNCHERS[data.provider] : undefined;
  if (data.status !== 'requires_action' || !launch) return processing;
  const opened = await launch({ paymentId: data.paymentId, clientData: data.clientData });
  if (opened.kind === 'unavailable') return { stay: NO_WINDOW };
  if (opened.kind === 'closed') return { stay: CLOSED_WINDOW };
  const confirmed = await confirmPayment(data.paymentId, opened.proof);
  // Anything but a finished order is settled on the confirming page, which keeps asking until it is.
  if (confirmed.ok && confirmed.data.status === 'completed' && confirmed.data.orderId) {
    return { go: `/checkout/confirmation/${confirmed.data.orderId}` };
  }
  return processing;
}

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
      const next = await nextStep(result.data);
      if ('stay' in next) {
        // The window was closed or never opened: the same key reopens the same payment on the next try.
        setFailure({ message: next.stay, backToCart: false });
        return setPaying(false);
      }
      announceCartChange();
      if (cart.discountMinor > 0)
        track({ name: 'deal_applied_at_checkout', deal: cart.deals[0]?.id ?? '' });
      return router.push(next.go);
    }
    // A lost connection keeps the key; anything the server answered starts afresh.
    if (result.status !== 0) key.current = crypto.randomUUID();
    setFailure({ message: result.message, backToCart: CART_CODES.has(result.code) });
    setPaying(false);
  }

  return { paying, failure, pay };
}
