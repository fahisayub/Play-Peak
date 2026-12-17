/**
 * Gift wrap and message (GIFT-1 to GIFT-6). One place for the price, the styles and the message rules, so the
 * checkout screen, the server and the order all read the same numbers. The server prices the wrap; the screen only
 * shows what the shared constant says.
 */
export const GIFT_STYLE_IDS = ['kraft', 'party', 'peak'] as const;
export type GiftStyleId = (typeof GIFT_STYLE_IDS)[number];

export const GIFT_WRAP = {
  /** ₹49, once per order however many games it holds. */
  priceMinor: 4900,
  messageMaxLength: 150,
  /** Longest raw text accepted before any counting, so a huge paste is refused cheaply. */
  messageMaxRawLength: 1000,
  styles: [
    { id: 'kraft', label: 'Classic Kraft' },
    { id: 'party', label: 'Party Pop' },
    { id: 'peak', label: 'Mountain Peak' },
  ],
} as const satisfies {
  priceMinor: number;
  messageMaxLength: number;
  messageMaxRawLength: number;
  styles: readonly { id: GiftStyleId; label: string }[];
};

/** What the shopper chose at checkout. */
export interface GiftOption {
  style: GiftStyleId;
  message?: string | undefined;
}

/** What an order keeps of the wrap it was paid with, so later changes to the styles or price never alter it. */
export interface GiftWrapCopy {
  style: GiftStyleId;
  label: string;
  priceMinor: number;
  message: string | null;
}

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

/** Characters as a person sees them: an emoji or an accented letter counts as one. */
export function countCharacters(text: string): number {
  if (!segmenter) return Array.from(text).length;
  return Array.from(segmenter.segment(text)).length;
}

/** The first `max` characters as people see them, so a paste never cuts an emoji in half. */
export function limitCharacters(text: string, max: number): string {
  if (!segmenter) return Array.from(text).slice(0, max).join('');
  let out = '';
  let count = 0;
  for (const part of segmenter.segment(text)) {
    if (count === max) break;
    out += part.segment;
    count++;
  }
  return out;
}

/** Plain text on one line: line breaks and tabs become spaces, other control characters go, spaces are tidied. */
export function cleanMessage(text: string): string {
  return text
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\p{Cc}/gu, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

export const giftStyleLabel = (id: GiftStyleId): string =>
  GIFT_WRAP.styles.find((style) => style.id === id)?.label ?? id;

/** The copy an order keeps, or null when the shopper chose no wrap. */
export function priceGiftWrap(gift: GiftOption | undefined | null): GiftWrapCopy | null {
  if (!gift) return null;
  const message = cleanMessage(gift.message ?? '');
  return {
    style: gift.style,
    label: giftStyleLabel(gift.style),
    priceMinor: GIFT_WRAP.priceMinor,
    message: message === '' ? null : message,
  };
}
