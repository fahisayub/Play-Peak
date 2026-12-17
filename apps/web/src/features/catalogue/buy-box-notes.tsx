import Link from 'next/link';
import { CART_LIMITS } from '@playpeak/shared';

interface BuyBoxNotesProps {
  inStock: boolean;
  signedOut: boolean;
  inCart: number;
  /** How many more of this game can still be added. */
  room: number;
  atMost: boolean;
}

/** The small lines under "Add to cart": what is already in the cart, and why more cannot be added. */
export function BuyBoxNotes({ inStock, signedOut, inCart, room, atMost }: BuyBoxNotesProps) {
  return (
    <>
      {inCart > 0 ? (
        <p className="text-[0.9375rem]" role="status">
          In your cart: {inCart}. <Link href="/cart">View cart</Link>
        </p>
      ) : null}
      {inStock && inCart > 0 && room < 1 ? (
        <p className="text-[0.9375rem] text-ink-soft">
          That is the most you can buy of this game, so you cannot add more.
        </p>
      ) : null}
      {inStock && signedOut ? (
        <p className="text-[0.9375rem] text-ink-soft">You will be asked to log in first.</p>
      ) : null}
      {inStock && inCart === 0 && atMost ? (
        <p className="text-[0.9375rem] text-ink-soft">
          You can buy up to {CART_LIMITS.quantity} of one game.
        </p>
      ) : null}
    </>
  );
}
