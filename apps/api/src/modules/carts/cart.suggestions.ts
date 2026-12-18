import { savingIfAdded } from '@playpeak/shared';
import type { ProductRepository, ProductStockRecord, ProductSummaryRecord } from '../products';
import { toDealLines, type BundleCategoryId } from './cart.pricing';
import type { ImageUrl } from './cart.presenter';
import type { CartLineRecord } from './cart.repository';

/** What the second game has in common with the one in the cart. A game with neither is never suggested. */
export type SuggestionMatch = 'age_and_players' | 'age' | 'players';

export interface SuggestionView {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  priceMinor: number;
  minAge: number;
  minPlayers: number;
  maxPlayers: number;
  /** What the shopper would save by adding it. */
  savingMinor: number;
  match: SuggestionMatch;
}

export interface SuggestionsView {
  /** The game in the cart that these go with, or null when there are no suggestions. */
  forName: string | null;
  items: SuggestionView[];
}

export const NO_SUGGESTIONS: SuggestionsView = { forName: null, items: [] };
export const MAX_SUGGESTIONS = 3;
/** More than any category will hold for a long while; the ranking below needs them all in one list. */
const CANDIDATES = 100;

export interface SuggestionDeps {
  products: Pick<ProductRepository, 'findStockByIds' | 'search'>;
  imageUrl: ImageUrl;
  bundleCategoryId: BundleCategoryId;
}

const canBuy = (product: { archived?: boolean; stock: number; reserved?: number }) =>
  !product.archived && product.stock - (product.reserved ?? 0) >= 1;

interface Ranked {
  candidate: ProductSummaryRecord;
  sameAge: boolean;
  sharesPlayers: boolean;
}

const average = (c: ProductSummaryRecord) => (c.ratingCount ? c.ratingSum / c.ratingCount : 0);

function rank(candidate: ProductSummaryRecord, anchor: ProductStockRecord): Ranked {
  return {
    candidate,
    sameAge: candidate.minAge === anchor.minAge,
    sharesPlayers:
      candidate.minPlayers <= anchor.maxPlayers && anchor.minPlayers <= candidate.maxPlayers,
  };
}

/** Same age first, then the same number of players, then the better rated, then the nearer in price. */
function byFit(anchor: ProductStockRecord) {
  const gap = (r: Ranked) => Math.abs(r.candidate.priceMinor - anchor.priceMinor);
  return (a: Ranked, b: Ranked) =>
    Number(b.sameAge) - Number(a.sameAge) ||
    Number(b.sharesPlayers) - Number(a.sharesPlayers) ||
    average(b.candidate) - average(a.candidate) ||
    gap(a) - gap(b) ||
    a.candidate.id.localeCompare(b.candidate.id);
}

const matchOf = ({ sameAge, sharesPlayers }: Ranked): SuggestionMatch =>
  sameAge && sharesPlayers ? 'age_and_players' : sameAge ? 'age' : 'players';

/**
 * The one board game in the cart, when it is the only one that counts toward the deal. With none the deal is
 * not in play yet, and with two or more it already applies, so there is nothing to suggest in either case.
 */
function onlyDealGame(
  lines: readonly CartLineRecord[],
  byId: ReadonlyMap<string, ProductStockRecord>,
  categoryId: string,
): ProductStockRecord | null {
  const inDeal = lines.flatMap((line) => {
    const product = byId.get(line.productId);
    return product && canBuy(product) && product.categoryId === categoryId
      ? [{ product, quantity: line.quantity }]
      : [];
  });
  const units = inDeal.reduce((sum, entry) => sum + entry.quantity, 0);
  return units === 1 ? (inDeal[0]?.product ?? null) : null;
}

/** Up to three board games that suit the same children as the one in the cart, each with what adding it would save. */
export async function suggestSecondGame(
  deps: SuggestionDeps,
  cart: { lines: readonly CartLineRecord[]; byId: ReadonlyMap<string, ProductStockRecord> },
): Promise<SuggestionsView> {
  const categoryId = await deps.bundleCategoryId();
  if (!categoryId) return NO_SUGGESTIONS;
  const anchor = onlyDealGame(cart.lines, cart.byId, categoryId);
  if (!anchor) return NO_SUGGESTIONS;

  const inCart = new Set(cart.lines.map((line) => line.productId));
  const { items } = await deps.products.search({ categoryId }, { page: 1, pageSize: CANDIDATES });
  const ranked = items
    .filter((item) => canBuy(item) && !inCart.has(item.id))
    .map((item) => rank(item, anchor))
    .filter((r) => r.sameAge || r.sharesPlayers)
    .sort(byFit(anchor))
    .slice(0, MAX_SUGGESTIONS);

  const bought = toDealLines([{ product: anchor, quantity: 1 }], categoryId);
  return {
    forName: ranked.length ? anchor.name : null,
    items: ranked.map((r) => ({
      id: r.candidate.id,
      slug: r.candidate.slug,
      name: r.candidate.name,
      imageUrl: r.candidate.imageKey ? deps.imageUrl(r.candidate.imageKey) : null,
      priceMinor: r.candidate.priceMinor,
      minAge: r.candidate.minAge,
      minPlayers: r.candidate.minPlayers,
      maxPlayers: r.candidate.maxPlayers,
      savingMinor: savingIfAdded(bought, r.candidate.priceMinor),
      match: matchOf(r),
    })),
  };
}
