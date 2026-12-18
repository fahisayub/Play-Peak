import { useId } from 'react';
import { InlineError } from '@/components/inline-error';
import type { PaymentChoice, PaymentPanelProps, ProviderData } from './checkout-types';
import { PAYMENT_PANELS } from './payment-panels';

/** The provider's own panel, or an apology when there is none to show. */
function PaymentPanelFor({
  provider,
  value,
  onChange,
}: Omit<PaymentPanelProps, 'provider'> & { provider: ProviderData | undefined }) {
  const Panel = provider ? PAYMENT_PANELS[provider.id] : undefined;
  if (!provider || !Panel) {
    return <InlineError message="There is no way to pay right now. Please try again later." />;
  }
  return <Panel provider={provider} value={value} onChange={onChange} />;
}

/** When more than one way to pay is switched on, the shopper picks one; with one, there is nothing to pick. */
function ProviderPicker({
  providers,
  value,
  onChange,
}: {
  providers: ProviderData[];
  value: PaymentChoice;
  onChange: (choice: PaymentChoice) => void;
}) {
  const name = useId();
  if (providers.length < 2) return null;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 font-semibold">How would you like to pay?</legend>
      {providers.map((provider) => (
        <label
          key={provider.id}
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-field border-[1.5px] border-rule bg-card p-3 has-[:checked]:border-ink"
        >
          <input
            type="radio"
            name={name}
            value={provider.id}
            checked={value.provider === provider.id}
            onChange={() => onChange({ provider: provider.id })}
            className="size-5 accent-[var(--pp-ink)]"
          />
          <span className="font-semibold">{provider.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Which way to pay (when there is a choice) and that way's own panel. */
export function PaymentStep({
  providers,
  value,
  onChange,
}: {
  providers: ProviderData[];
  value: PaymentChoice;
  onChange: (choice: PaymentChoice) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <ProviderPicker providers={providers} value={value} onChange={onChange} />
      <PaymentPanelFor
        provider={providers.find((item) => item.id === value.provider)}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}
