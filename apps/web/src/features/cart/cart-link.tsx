'use client';

import { ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { useCartCount } from './use-cart-count';

/** The header's cart: an icon, with the number of games when there are any (docs/SCREENS.md section 4). */
export function CartLink() {
  const count = useCartCount();
  const label = count ? `Cart, ${count} ${count === 1 ? 'game' : 'games'}` : 'Cart';
  return (
    <Link
      href="/cart"
      aria-label={label}
      className="relative grid size-11 place-items-center rounded-field text-ink hover:bg-paper-2"
    >
      <ShoppingCart className="size-6" aria-hidden="true" />
      {count ? (
        <span
          key={count}
          aria-hidden="true"
          className="absolute right-0 top-0 grid min-w-5 animate-pop place-items-center rounded-full bg-primary px-1 text-[0.8125rem] font-bold leading-5 text-primary-foreground"
        >
          {count}
        </span>
      ) : null}
    </Link>
  );
}
