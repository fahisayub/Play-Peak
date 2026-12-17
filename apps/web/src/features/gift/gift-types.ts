import { GIFT_WRAP, type GiftOption, type GiftStyleId } from '@playpeak/shared';

/** What the shopper has done in the gift step so far. Nothing is on until they tick the box (GIFT-1). */
export interface GiftChoice {
  on: boolean;
  /** No style is pre-chosen: wrap needs a deliberate pick (GIFT-2). */
  style: GiftStyleId | null;
  message: string;
}

export const NO_GIFT: GiftChoice = { on: false, style: null, message: '' };

/** What the wrap adds to the total. The server decides the real figure; this is only what is shown. */
export const giftFeeMinor = (choice: GiftChoice): number => (choice.on ? GIFT_WRAP.priceMinor : 0);

/** True while wrap is on but a style is still to be chosen. */
export const needsStyle = (choice: GiftChoice): boolean => choice.on && choice.style === null;

/** The part of the order request that carries the wrap; nothing at all when the box is not ticked. */
export function giftRequest(choice: GiftChoice): GiftOption | undefined {
  if (!choice.on || !choice.style) return undefined;
  const message = choice.message.trim();
  return message ? { style: choice.style, message } : { style: choice.style };
}
