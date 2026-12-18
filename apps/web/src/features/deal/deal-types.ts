import type { DealStatus } from '@playpeak/shared';

export type { DealStatus };

/** What the second game has in common with the one in the cart (docs/API.md section 4). */
export type SuggestionMatch = 'age_and_players' | 'age' | 'players';

export interface SuggestionData {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  priceMinor: number;
  minAge: number;
  minPlayers: number;
  maxPlayers: number;
  savingMinor: number;
  match: SuggestionMatch;
}

export interface SuggestionsData {
  /** The game in the cart these go with, or null when there is nothing to suggest. */
  forName: string | null;
  items: SuggestionData[];
}
