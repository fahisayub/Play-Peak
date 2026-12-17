import { useId } from 'react';
import { GIFT_WRAP, type GiftStyleId } from '@playpeak/shared';
import { GiftExamplesDialog } from './gift-examples-dialog';
import { EXAMPLE_BADGE, GIFT_STYLE_LEGEND, GIFT_STYLE_NOTE } from './gift-copy';
import { styleCopy } from './gift-photos';

interface GiftStylePickerProps {
  value: GiftStyleId | null;
  onChange: (style: GiftStyleId) => void;
}

/**
 * Three styles at one price, each with a photo and a "See examples" button (GIFT-2, GIFT-7). On a phone each is a
 * row with the picture at the left; from 640px they sit side by side with the picture on top.
 */
export function GiftStylePicker({ value, onChange }: GiftStylePickerProps) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-semibold">{GIFT_STYLE_LEGEND}</legend>
      <p className="text-[0.9375rem] text-ink-soft">{GIFT_STYLE_NOTE}</p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
        {GIFT_WRAP.styles.map(({ id, label }) => {
          const copy = styleCopy(id);
          const cover = copy.photos[0]!;
          return (
            <div
              key={id}
              className="flex flex-col rounded-card border-[1.5px] border-rule bg-card has-[:checked]:border-2 has-[:checked]:border-ink"
            >
              <label className="flex min-h-11 flex-1 cursor-pointer gap-3 p-3 sm:flex-col">
                <span className="flex w-[104px] shrink-0 flex-col gap-1 sm:w-full">
                  <img
                    src={cover.src}
                    alt={cover.alt}
                    width={900}
                    height={600}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[3/2] w-full rounded-field bg-paper-2 object-contain"
                  />
                  <span className="text-[0.875rem] text-ink-soft">{EXAMPLE_BADGE}</span>
                </span>
                <span className="flex items-start gap-2">
                  <input
                    type="radio"
                    name={name}
                    value={id}
                    checked={value === id}
                    onChange={() => onChange(id)}
                    className="mt-1 size-5 shrink-0 accent-[var(--pp-ink)]"
                  />
                  <span>
                    <span className="block font-semibold">{label}</span>
                    <span className="text-[0.9375rem] text-ink-soft">{copy.summary}</span>
                  </span>
                </span>
              </label>
              <div className="px-2 pb-2">
                <GiftExamplesDialog style={id} onChoose={onChange} />
              </div>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
