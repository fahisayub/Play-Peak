import { GIFT_WRAP, countCharacters, limitCharacters } from '@playpeak/shared';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/form-field';
import { GiftCardPreview } from './gift-card-preview';
import {
  MESSAGE_HINT,
  MESSAGE_LABEL,
  MESSAGE_PLACEHOLDER,
  counterAnnouncement,
  counterText,
} from './gift-copy';

/** Spoken only near the limit, so a screen reader is not read every keystroke. */
const ANNOUNCE_FROM = GIFT_WRAP.messageMaxLength - 20;

/** One line of plain text, never past the limit: a paste is cut to fit and line breaks become spaces (GIFT-3). */
export const fitMessage = (text: string): string =>
  limitCharacters(text.replace(/[\r\n]+/g, ' '), GIFT_WRAP.messageMaxLength);

interface GiftMessageProps {
  value: string;
  onChange: (message: string) => void;
}

/** The message box with its counter, and the card preview beside it from 640px up. */
export function GiftMessage({ value, onChange }: GiftMessageProps) {
  const used = countCharacters(value);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <FormField label={MESSAGE_LABEL} hint={MESSAGE_HINT}>
          {(field) => (
            <Textarea
              {...field}
              rows={4}
              value={value}
              placeholder={MESSAGE_PLACEHOLDER}
              autoComplete="off"
              onChange={(event) => onChange(fitMessage(event.target.value))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault();
              }}
            />
          )}
        </FormField>
        <p className="text-[0.9375rem] text-ink-soft tabular-nums">{counterText(used)}</p>
        <p role="status" className="sr-only">
          {used >= ANNOUNCE_FROM ? counterAnnouncement(used) : ''}
        </p>
      </div>
      <GiftCardPreview message={value} />
    </div>
  );
}
