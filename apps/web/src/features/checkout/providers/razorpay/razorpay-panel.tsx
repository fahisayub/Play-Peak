import type { PaymentPanelProps } from '../../checkout-types';

/**
 * Razorpay's panel: nothing to choose here, because UPI, cards and net banking are chosen in Razorpay's own
 * window, which opens when the shopper presses Pay. We never see a card number, UPI id or bank detail.
 */
export function RazorpayPanel({ provider }: PaymentPanelProps) {
  return (
    <div className="flex flex-col gap-2">
      <p>Pay with UPI, a card or net banking in a secure window from Razorpay.</p>
      <p className="text-[0.9375rem] text-ink-soft">
        We never see your card or UPI details. They go straight to Razorpay.
      </p>
      {provider.mode === 'test' ? (
        <p
          role="note"
          className="rounded-field border border-rule bg-yellow-tint p-3 font-semibold"
        >
          Test payment. No money is taken.
        </p>
      ) : null}
    </div>
  );
}
