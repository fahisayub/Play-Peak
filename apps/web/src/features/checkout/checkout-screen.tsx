'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatMinor } from '@playpeak/shared';
import { InlineError } from '@/components/inline-error';
import { Button } from '@/components/ui/button';
import type { AddressData } from '@/features/addresses/address-types';
import type { CartData } from '@/features/cart/cart-types';
import { GIFT_HEADING } from '@/features/gift/gift-copy';
import { GiftSection } from '@/features/gift/gift-section';
import { useGift } from '@/features/gift/use-gift';
import { AddressPicker } from './address-picker';
import type {
  OpenPaymentData,
  PaymentChoice,
  PaymentPanelProps,
  ProviderData,
} from './checkout-types';
import { OrderSummary } from './order-summary';
import { PAYMENT_PANELS } from './payment-panels';
import { useCheckout, type CheckoutFailure } from './use-checkout';

interface CheckoutScreenProps {
  cart: CartData;
  addresses: AddressData[];
  providers: ProviderData[];
  /** A payment the shopper started and has not finished, if there is one. */
  openPayment?: OpenPaymentData | null;
}

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-2xl">{title}</h2>
      {children}
    </section>
  );
}

/** What went wrong, above the button; "Back to cart" when the cart needs another look. */
function FailureNotice({ failure }: { failure: CheckoutFailure }) {
  return (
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
  );
}

/** A payment from an earlier try is still being confirmed: say so, and where to watch it. */
function OpenPaymentNotice({ paymentId }: { paymentId: string }) {
  return (
    <div role="status" className="rounded-field border border-rule bg-yellow-tint p-4">
      <p>
        We are still confirming a payment you started.{' '}
        <Link href={`/checkout/processing/${paymentId}`}>Check on it</Link> before paying again, so
        you are not charged twice.
      </p>
    </div>
  );
}

/** The provider's own panel, or an apology when there is none to show. */
function PaymentPanelFor({
  provider,
  value,
  onChange,
}: Omit<PaymentPanelProps, 'provider'> & { provider: ProviderData | undefined }) {
  const Panel = provider ? PAYMENT_PANELS[provider.id] : undefined;
  if (!provider || !Panel)
    return <InlineError message="There is no way to pay right now. Please try again later." />;
  return <Panel provider={provider} value={value} onChange={onChange} />;
}

/** Pay needs an address, a way to pay we have a panel for, and a style when wrap is on. */
const canPay = (addressId: string | null, provider: string, waitingForStyle: boolean): boolean =>
  Boolean(addressId) && provider in PAYMENT_PANELS && !waitingForStyle;

/** Address, summary and payment on one page, with one primary button: "Pay ₹…". */
export function CheckoutScreen({
  cart,
  addresses: saved,
  providers,
  openPayment = null,
}: CheckoutScreenProps) {
  const [addresses, setAddresses] = useState(saved);
  const [addressId, setAddressId] = useState<string | null>(saved[0]?.id ?? null);
  const [payment, setPayment] = useState<PaymentChoice>({ provider: providers[0]?.id ?? '' });
  const { gift, setGift, wrapMinor, waitingForStyle } = useGift();
  const { paying, failure, pay } = useCheckout();
  const chosen = providers.find((item) => item.id === payment.provider);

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
        <Step title={GIFT_HEADING}>
          <GiftSection value={gift} onChange={setGift} />
        </Step>
        <Step title="Pay">
          <PaymentPanelFor provider={chosen} value={payment} onChange={setPayment} />
        </Step>
      </div>
      <div className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
        <OrderSummary cart={cart} giftWrapMinor={wrapMinor} />
        {openPayment ? <OpenPaymentNotice paymentId={openPayment.paymentId} /> : null}
        {failure ? <FailureNotice failure={failure} /> : null}
        <Button
          type="button"
          variant="primary"
          loading={paying}
          disabled={!canPay(addressId, payment.provider, waitingForStyle)}
          onClick={() => addressId && void pay({ addressId, payment, cart, gift })}
        >
          Pay {formatMinor(cart.totalMinor + wrapMinor, cart.currency)}
        </Button>
        {!addressId ? (
          <p className="text-[0.9375rem] text-ink-soft">Add an address to pay.</p>
        ) : null}
        {waitingForStyle ? (
          <p className="text-[0.9375rem] text-ink-soft">
            Choose a gift wrap style, or untick gift wrap.
          </p>
        ) : null}
      </div>
    </div>
  );
}
