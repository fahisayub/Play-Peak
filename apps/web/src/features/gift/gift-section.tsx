import type { GiftChoice } from './gift-types';
import { GIFT_CHECKBOX, GIFT_CHECKBOX_HINT } from './gift-copy';
import { GiftMessage } from './gift-message';
import { GiftStylePicker } from './gift-style-picker';

interface GiftSectionProps {
  value: GiftChoice;
  onChange: (choice: GiftChoice) => void;
}

/**
 * The gift step: one unticked box with the price in its label. Ticking it shows the styles and the message box;
 * nothing is added until it is ticked, and the choice is never carried to another order (GIFT-1).
 */
export function GiftSection({ value, onChange }: GiftSectionProps) {
  return (
    <div className="flex flex-col gap-5">
      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-field border-[1.5px] border-rule bg-card p-3 has-[:checked]:border-ink">
        <input
          type="checkbox"
          checked={value.on}
          onChange={(event) => onChange({ ...value, on: event.target.checked })}
          className="mt-1 size-5 accent-[var(--pp-ink)]"
        />
        <span>
          <span className="block font-semibold">{GIFT_CHECKBOX}</span>
          <span className="text-[0.9375rem] text-ink-soft">{GIFT_CHECKBOX_HINT}</span>
        </span>
      </label>
      {value.on ? (
        <>
          <GiftStylePicker
            value={value.style}
            onChange={(style) => onChange({ ...value, style })}
          />
          <GiftMessage
            value={value.message}
            onChange={(message) => onChange({ ...value, message })}
          />
        </>
      ) : null}
    </div>
  );
}
