import { formatMinor } from '@playpeak/shared';
import { playersChoice, stageName, withChange, type ListFilters } from './list-filters';

export interface FilterChip {
  key: string;
  label: string;
  /** The filters left after removing this chip. */
  without: ListFilters;
}

const rupees = (value: number): string => formatMinor(value * 100);

function priceLabel({ priceMin, priceMax }: ListFilters): string | null {
  if (priceMin !== undefined && priceMax !== undefined)
    return `${rupees(priceMin)} to ${rupees(priceMax)}`;
  if (priceMin !== undefined) return `From ${rupees(priceMin)}`;
  if (priceMax !== undefined) return `Up to ${rupees(priceMax)}`;
  return null;
}

function playersLabel(filters: ListFilters): string | null {
  const choice = playersChoice(filters);
  return choice ? `${choice.label} ${choice.key === '1' ? 'player' : 'players'}` : null;
}

/**
 * The chips shown above the results, one per active filter. The category is a chip only on `/products`,
 * because on a category page it is the page itself.
 */
export function filterChips(
  filters: ListFilters,
  categoryNames: ReadonlyMap<string, string>,
  onCategoryPage: boolean,
): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.q)
    chips.push({
      key: 'q',
      label: `“${filters.q}”`,
      without: withChange(filters, { q: undefined }),
    });
  if (filters.age) {
    chips.push({
      key: 'age',
      label: `${stageName(filters.age)} ${filters.age}+`,
      without: withChange(filters, { age: undefined }),
    });
  }
  const players = playersLabel(filters);
  if (players) {
    const without = withChange(filters, { playersMin: undefined, playersMax: undefined });
    chips.push({ key: 'players', label: players, without });
  }
  if (filters.category && !onCategoryPage) {
    const label = categoryNames.get(filters.category) ?? filters.category;
    chips.push({ key: 'category', label, without: withChange(filters, { category: undefined }) });
  }
  const price = priceLabel(filters);
  if (price) {
    const without = withChange(filters, { priceMin: undefined, priceMax: undefined });
    chips.push({ key: 'price', label: price, without });
  }
  return chips;
}
