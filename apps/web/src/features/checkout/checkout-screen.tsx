'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatMinor } from '@playpeak/shared';
import { InlineError } from '@/components/inline-error';
import { Button } from '@/components/ui/button';
import type { AddressData } from '@/features/addresses/address-types';
import type { CartData } from '@/features/cart/cart-types';
import { AddressPicker } from './address-picker';
import type { PaymentChoice, ProviderData } from './checkout-types';
import { OrderSummary } from './order-summary';
import { PAYMENT_PANELS } from './payment-panels';
import { useCheckout } from './use-checkout';

interface CheckoutScreenProps {
  cart: CartData;
  addresses: AddressData[];
  providers: ProviderData[];
}

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl">{title}</h2>
      {children}
    </section>
  );
}

/** Address, summary and payment on one page, with one primary button: "Pay ₹…". */
export function CheckoutScreen({ cart, addresses: saved, providers }: CheckoutScreenProps) {
  const [addresses, setAddresses] = useState(saved);
  const [addressId, setAddressId] = useState<string | null>(saved[0]?.id ?? null);
  const [payment, setPayment] = useState<PaymentChoice>({ provider: providers[0]?.id ?? '' });
  const { paying, failure, pay } = useCheckout();
  const Panel = PAYMENT_PANELS[payment.provider];
  const ready = Boolean(addressId && Panel);

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex flex-col gap-8">
        <Step title="Where should we send it?">
          <AddressPicker
            addresses={addresses}
            selectedId={addressId}
            onSelect={setAddressId}
            onAdded={(address) => {
              setAddresses((list) => [...list, address]);
              setAddressId(address.id);
            }}
          />
        </Step>
        <Step title="Pay">
          {Panel ? (
            <Panel value={payment} onChange={setPayment} />
          ) : (
            <InlineError message="There is no way to pay right now. Please try again later." />
          )}
        </Step>
      </div>
      <div className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
        <OrderSummary cart={cart} />
        {failure ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-field border border-rule bg-pink-tint p-4"
          >
            <p>{failure.message}</p>
            {failure.backToCart ? (
              <Button asChild size="small" className="self-start">
                <Link href="/cart">Back to cart</Link>
              </Button>
            ) : null}
          </div>
        ) : null}
        <Button
          type="button"
          variant="primary"
          loading={paying}
          disabled={!ready}
          onClick={() => addressId && void pay(addressId, payment, cart)}
        >
          Pay {formatMinor(cart.totalMinor, cart.currency)}
        </Button>
        {!addressId ? <p className="text-[15px] text-ink-soft">Add an address to pay.</p> : null}
      </div>
    </div>
  );
}
