import { ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { Container } from '@/components/container';
import { Logo } from '@/components/logo';
import { MobileMenu } from '@/components/mobile-menu';
import { SearchBox } from '@/components/search-box';
import { AccountMenu } from '@/features/auth/account-menu';

const navLink =
  'hidden min-h-11 items-center px-3 font-semibold text-ink no-underline hover:underline lg:flex';

/**
 * Wordmark, search, "Shop", "About", cart and the account menu (SCREENS.md section 4). The header is static,
 * so pages can still be cached; the account part asks who is signed in once the page has loaded.
 */
export function SiteHeader() {
  return (
    <header className="relative border-b border-rule bg-paper">
      <Container className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 py-3 md:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-4">
        <Logo />
        <SearchBox className="order-3 col-span-2 md:order-none md:col-span-1" />
        <div className="flex items-center gap-1">
          <Link href="/products" className={navLink}>
            Shop
          </Link>
          <Link href="/about" className={navLink}>
            About
          </Link>
          <Link
            href="/cart"
            aria-label="Cart"
            className="grid size-11 place-items-center rounded-field text-ink hover:bg-paper-2"
          >
            <ShoppingCart className="size-6" aria-hidden="true" />
          </Link>
          <div className="hidden lg:block">
            <AccountMenu />
          </div>
          <MobileMenu />
        </div>
      </Container>
    </header>
  );
}
