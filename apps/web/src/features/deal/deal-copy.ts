import { BUNDLE_DEAL, formatMinor, savingIfAdded } from '@playpeak/shared';
import { playersSentence } from '@/features/catalogue/catalogue-format';
import type { DealStatus, SuggestionData, SuggestionMatch } from './deal-types';

const { minUnits, percentOff } = BUNDLE_DEAL;

/** Every sentence about the deal lives here, so the cart, the product page and the order always say the same thing. */
/** The offer after its label: "Bundle deal: any 2 board games, 10% off. Applied automatically in your cart." */
export const OFFER_REST = `any ${minUnits} board games, ${percentOff}% off. Applied automatically in your cart.`;
export const OFFER_LEAD = `${BUNDLE_DEAL.label}:`;
export const PROMPT_HEADING = `Add one more board game, save ${percentOff}%`;
export const ENDED_TEXT =
  'The bundle deal no longer applies. Add one more board game to get it back.';
export const CATEGORY_PATH = `/category/${BUNDLE_DEAL.categorySlug}`;

/** "Bundle deal (10% off board games)": the label of the discount row wherever totals are listed. */
export const dealRowLabel = (label: string, percent: number): string =>
  `${label} (${percent}% off board games)`;

export const progressText = (deal: DealStatus): string =>
  `You have ${deal.eligibleUnits} of ${deal.minUnits}. The ${deal.percentOff}% comes off both games automatically.`;

export function appliedHeading(deal: DealStatus): string {
  const games = deal.eligibleUnits === deal.minUnits ? `your ${deal.eligibleUnits}` : 'all';
  const count = deal.eligibleUnits === deal.minUnits ? '' : ` ${deal.eligibleUnits}`;
  return `${deal.label} applied: ${deal.percentOff}% off ${games}${count} board games.`;
}

export const savedText = (savedMinor: number, currency: string): string =>
  `You save ${formatMinor(savedMinor, currency)}.`;

const MATCH_TEXT: Record<SuggestionMatch, string> = {
  age_and_players: 'Same age group and player count',
  age: 'Same age group',
  players: 'Same player count',
};
export const matchText = (match: SuggestionMatch): string => MATCH_TEXT[match];

/** "Ages 8+, 2 to 4 players": the facts the shopper chooses by. */
export const tileFacts = (s: Pick<SuggestionData, 'minAge' | 'minPlayers' | 'maxPlayers'>) =>
  `Ages ${s.minAge}+, ${playersSentence(s.minPlayers, s.maxPlayers)}`;

export const addButtonLabel = (savingMinor: number, currency: string): string =>
  `Add, save ${formatMinor(savingMinor, currency)}`;

/** The message after "Add to cart" on a product page. */
export function addedMessage(deal: DealStatus | undefined, currency: string): string {
  if (!deal) return 'Added to your cart.';
  if (deal.applied)
    return `Added to your cart. ${deal.label} applied: ${savedText(deal.savedMinor, currency)}`;
  if (deal.eligibleUnits === 1)
    return `Added to your cart. Add one more board game to save ${deal.percentOff}%.`;
  return 'Added to your cart.';
}

/** What the product page needs to know about the cart. */
export interface NoteCart {
  currency: string;
  deals: DealStatus[];
  items: {
    productId: string;
    name: string;
    priceMinor: number;
    quantity: number;
    inDeal: boolean;
  }[];
}

/** The line under the price of a board game: the offer, or what buying it with the game in the cart saves. */
export function productNote(
  cart: NoteCart | null,
  product: { id: string; priceMinor: number },
): { lead: string; rest: string } {
  const deal = cart?.deals[0];
  const lead = OFFER_LEAD;
  if (!cart || !deal)
    return {
      lead,
      rest: OFFER_REST,
    };
  if (deal.applied) return { lead, rest: 'applied in your cart.' };
  const anchor = cart.items.find((line) => line.inDeal);
  if (deal.eligibleUnits !== 1 || !anchor)
    return {
      lead,
      rest: OFFER_REST,
    };
  if (anchor.productId === product.id)
    return { lead, rest: `add one more board game to your cart and save ${percentOff}%.` };
  const lines = cart.items
    .filter((line) => line.inDeal)
    .map((line) => ({
      productId: line.productId,
      unitPriceMinor: line.priceMinor,
      quantity: line.quantity,
      eligible: true,
    }));
  const saving = savingIfAdded(lines, product.priceMinor);
  return {
    lead,
    rest: `buy this with ${anchor.name} and save ${formatMinor(saving, cart.currency)} on both.`,
  };
}
