import { useId } from 'react';
import type { PaymentPanelProps } from '../../checkout-types';

const OPTIONS = [
  { value: 'success', label: 'Simulate success', hint: 'The payment goes through.' },
  {
    value: 'failure',
    label: 'Simulate failure',
    hint: 'The payment is declined, so you can see what happens.',
  },
] as const;

/** The test payment's panel: choose what the pretend payment does. No card is asked for and nothing is charged. */
export function FakePanel({ value, onChange }: PaymentPanelProps) {
  const name = useId();
  const chosen = value.simulate ?? 'success';
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-[0.9375rem] text-ink-soft">
        This is a demo shop. Nothing is charged or shipped.
      </legend>
      {OPTIONS.map((option) => (
        <label
          key={option.value}
          className="flex min-h-11 cursor-pointer items-start gap-3 rounded-field border-[1.5px] border-rule bg-card p-3 has-[:checked]:border-ink"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={chosen === option.value}
            onChange={() => onChange({ provider: value.provider, simulate: option.value })}
            className="mt-1 size-5 accent-[var(--pp-ink)]"
          />
          <span>
            <span className="block font-semibold">{option.label}</span>
            <span className="text-[0.9375rem] text-ink-soft">{option.hint}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
