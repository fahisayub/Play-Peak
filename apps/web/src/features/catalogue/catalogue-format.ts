import { AGE_STAGES } from '@playpeak/shared';

/** "2", "2 to 4": the number of players as the fit block shows it. */
export const playersValue = (min: number, max: number): string =>
  min === max ? `${min}` : `${min} to ${max}`;

/** "20 min", "20 to 30 min". */
export const playTimeValue = (min: number, max: number): string =>
  min === max ? `${min} min` : `${min} to ${max} min`;

/** Whole sentence for the product page: "2 to 4 players", "1 player". */
export const playersSentence = (min: number, max: number): string =>
  `${playersValue(min, max)} ${max === 1 ? 'player' : 'players'}`;

export function stageFor(minAge: number) {
  return AGE_STAGES.find((stage) => stage.minAge === minAge) ?? AGE_STAGES[0];
}

/** "Only N left" shows at 5 or fewer in stock (CAT-6). */
export const LOW_STOCK_AT = 5;
export const isLowStock = (stock: number): boolean => stock > 0 && stock <= LOW_STOCK_AT;

interface Facts {
  boxAge: number;
  minPlayers: number;
  maxPlayers: number;
  playTimeMin: number;
  playTimeMax: number;
}

/** The product page's description starts with the facts: "Ages 5+, 2 to 4 players, 20 to 30 min". */
export const factsLine = (facts: Facts): string =>
  `Ages ${facts.boxAge}+, ${playersSentence(facts.minPlayers, facts.maxPlayers)}, ${playTimeValue(facts.playTimeMin, facts.playTimeMax)}`;
