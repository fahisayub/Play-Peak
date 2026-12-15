import { Container } from '@/components/container';
import { requireUser } from '@/features/auth/server-session';
import { CartScreen } from '@/features/cart/cart-screen';
import type { CartData } from '@/features/cart/cart-types';
import { AccountDataError } from '@/components/account-data-error';
import { AccountDataUnavailableError, readSignedIn } from '@/lib/api/signed-in-read';
import { privatePageMetadata } from '@/lib/seo/page-metadata';

export const metadata = privatePageMetadata('Your cart');

export default async function CartPage() {
  await requireUser('/cart');
  let cart: CartData | undefined;
  try {
    cart = (await readSignedIn<CartData>('/api/v1/cart', '/cart'))?.data;
  } catch (error) {
    if (!(error instanceof AccountDataUnavailableError)) throw error;
  }
  return (
    <Container className="py-8 md:py-10">
      <h1 className="mb-6">Your cart</h1>
      {cart ? <CartScreen initial={cart} /> : <AccountDataError what="your cart" />}
    </Container>
  );
}
