import { GIFT_WRAP, formatMinor } from '@playpeak/shared';

/** Every sentence about gift wrap lives here, so checkout, the cart, orders and the team's screen say the same thing. */
const PRICE = formatMinor(GIFT_WRAP.priceMinor, 'INR');

export const GIFT_HEADING = 'Gift options';
export const GIFT_CHECKBOX = `Add gift wrap, ${PRICE}`;
export const GIFT_CHECKBOX_HINT = 'One wrap and one card for the whole order, however many games.';
export const GIFT_CART_NOTE = `Gift wrap and a message are available at checkout, ${PRICE}.`;
export const GIFT_STYLE_LEGEND = 'Choose a wrap style';
export const GIFT_STYLE_NOTE = 'All styles cost the same. The choice is about looks.';
export const EXAMPLE_BADGE = 'Example photo';
export const EXAMPLES_BUTTON = 'See examples';
export const MESSAGE_LABEL = 'Your message (optional)';
export const MESSAGE_PLACEHOLDER = 'Happy birthday, Aarav! Have fun.';
export const MESSAGE_HINT = 'The card goes inside the wrap, with the game.';
export const PREVIEW_LABEL = 'How the card will read';
export const PREVIEW_EMPTY = 'Your words will show here.';

export const GOOD_TO_KNOW_HEADING = 'Good to know';
export const GOOD_TO_KNOW = [
  "The wrap covers the game's own box. The parcel still travels in a plain shipping carton.",
  'The card goes inside the wrap, not outside, so it stays a surprise.',
  'The photos are examples. Paper, colours and ribbon may differ a little from what you see.',
  'Wrapping does not change delivery. Prices are not written on the card.',
];

export const counterText = (used: number): string =>
  `${used} of ${GIFT_WRAP.messageMaxLength} characters`;
export const counterAnnouncement = (used: number): string =>
  used >= GIFT_WRAP.messageMaxLength
    ? `That is the ${GIFT_WRAP.messageMaxLength} character limit.`
    : `${GIFT_WRAP.messageMaxLength - used} characters left.`;

export const wrapRowLabel = 'Gift wrap';
export const orderWrapHeading = (label: string): string => `Gift wrap: ${label}`;
export const ORDER_MESSAGE_LABEL = 'Your message';
export const ORDER_NO_MESSAGE = 'No message.';
export const TEAM_HEADING = 'Gift wrap: pack this order with the style and card below';
export const TEAM_MESSAGE_LABEL = 'Write on the card';

export const EXAMPLES_TITLE = (label: string): string => `${label}: example photos`;
export const EXAMPLES_CLOSE = 'Close';
export const EXAMPLES_PREVIOUS = 'Previous photo';
export const EXAMPLES_NEXT = 'Next photo';
export const exampleCounter = (index: number, total: number): string => `${index} of ${total}`;
export const CHOOSE_STYLE = (label: string): string => `Choose ${label}`;
