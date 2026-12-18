import { redirect } from 'next/navigation';
import { AccountDataError } from '@/components/account-data-error';
import { Container } from '@/components/container';
import type { AddressData } from '@/features/addresses/address-types';
import { requireUser } from '@/features/auth/server-session';
import type { CartData } from '@/features/cart/cart-types';
import { CheckoutScreen } from '@/features/checkout/checkout-screen';
import type { OpenPaymentData, ProviderData } from '@/features/checkout/checkout-types';
import { AccountDataUnavailableError, readSignedIn } from '@/lib/api/signed-in-read';
import { privatePageMetadata } from '@/lib/seo/page-metadata';

export const metadata = privatePageMetadata('Check out');

async function load() {
  const [cart, addresses, providers, open] = await Promise.all([
    readSignedIn<CartData>('/api/v1/cart', '/checkout'),
    readSignedIn<AddressData[]>('/api/v1/addresses', '/checkout'),
    readSignedIn<ProviderData[]>('/api/v1/payment-providers', '/checkout'),
    // Only a notice: if it cannot be read, checkout still works, and the shop refuses a second open payment anyway.
    readSignedIn<OpenPaymentData | null>('/api/v1/payments/open', '/checkout').catch(() => null),
  ]);
  if (!cart || !addresses || !providers) throw new AccountDataUnavailableError('/checkout');
  return {
    cart: cart.data,
    addresses: addresses.data,
    providers: providers.data,
    openPayment: open?.data ?? null,
  };
}

export default async function CheckoutPage() {
  await requireUser('/checkout');
  let data: Awaited<ReturnType<typeof load>> | undefined;
  try {
    data = await load();
  } catch (error) {
    if (!(error instanceof AccountDataUnavailableError)) throw error;
  }
  // An empty or blocked cart goes back to the cart, where the problem is explained (docs/SCREENS.md, Checkout).
  if (data && !data.cart.canCheckout) redirect('/cart');
  return (
    <Container className="py-8 md:py-10">
      <h1 className="mb-6">Check out</h1>
      {data ? <CheckoutScreen {...data} /> : <AccountDataError what="checkout" />}
    </Container>
  );
}
