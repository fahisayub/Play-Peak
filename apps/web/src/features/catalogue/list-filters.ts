import { AGE_STAGES, PLAYER_CHOICES, STAGE_AGES, TEXT_LIMITS } from '@playpeak/shared';

/** Every filter a shopper can set. Prices are whole rupees here and paise only on the way to the API (Q4). */
export interface ListFilters {
  q?: string;
  age?: number;
  playersMin?: number;
  playersMax?: number;
  category?: string;
  priceMin?: number;
  priceMax?: number;
  page: number;
}

export type RawParams = Record<string, string | string[] | undefined>;

const MAX_PAGE = 10_000;
const MAX_RUPEES = 1_000_000;

const first = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

function wholeNumber(value: string | undefined, min: number, max: number): number | undefined {
  if (!value || !/^\d{1,9}$/.test(value)) return undefined;
  const number = Number(value);
  return number >= min && number <= max ? number : undefined;
}

function parseAge(raw: RawParams): number | undefined {
  const age = wholeNumber(first(raw.age), 0, 99);
  return age !== undefined && (STAGE_AGES as readonly number[]).includes(age) ? age : undefined;
}

/** The four picker choices only: 1, 2, 3 to 4, or 5 and over. Anything else is dropped (docs/SCREENS.md section 2). */
function parsePlayers(raw: RawParams): Pick<ListFilters, 'playersMin' | 'playersMax'> {
  const min = wholeNumber(first(raw.playersMin), 1, 99);
  const max = wholeNumber(first(raw.playersMax), 1, 99);
  const choice = PLAYER_CHOICES.find(
    (option) =>
      option.min === min && (option.key === '5+' ? max === undefined : option.max === max),
  );
  if (!choice) return {};
  return choice.key === '5+'
    ? { playersMin: 5 }
    : { playersMin: choice.min, playersMax: choice.max };
}

function parseText(value: string | undefined): string | undefined {
  const text = value?.trim().slice(0, TEXT_LIMITS.searchQuery).trim();
  return text || undefined;
}

function parseSlug(value: string | undefined): string | undefined {
  return value && /^[a-z0-9-]{1,60}$/.test(value) ? value : undefined;
}

/** Reads the address. A value that is not valid is ignored, as if it was not there. */
export function parseFilters(raw: RawParams): ListFilters {
  const filters: ListFilters = { page: wholeNumber(first(raw.page), 1, MAX_PAGE) ?? 1 };
  const q = parseText(first(raw.q));
  const age = parseAge(raw);
  const category = parseSlug(first(raw.category));
  const priceMin = wholeNumber(first(raw.priceMin), 0, MAX_RUPEES);
  const priceMax = wholeNumber(first(raw.priceMax), 0, MAX_RUPEES);
  return {
    ...filters,
    ...(q ? { q } : {}),
    ...(age ? { age } : {}),
    ...parsePlayers(raw),
    ...(category ? { category } : {}),
    ...(priceMin !== undefined ? { priceMin } : {}),
    ...(priceMax !== undefined ? { priceMax } : {}),
  };
}

type Pairs = [string, string][];

function filterPairs(filters: ListFilters): Pairs {
  const pairs: Pairs = [];
  const add = (key: string, value: string | number | undefined) => {
    if (value !== undefined && value !== '') pairs.push([key, String(value)]);
  };
  add('q', filters.q);
  add('age', filters.age);
  add('playersMin', filters.playersMin);
  add('playersMax', filters.playersMax);
  add('category', filters.category);
  add('priceMin', filters.priceMin);
  add('priceMax', filters.priceMax);
  return pairs;
}

/** The query string for the page address: filters in a fixed order, and no `page` on page 1. */
export function toAddressQuery(filters: ListFilters): string {
  const pairs = filterPairs(filters);
  if (filters.page > 1) pairs.push(['page', String(filters.page)]);
  return new URLSearchParams(pairs).toString();
}

/** The query string for the API: prices in paise, and the page size when it is not the default. */
export function toApiQuery(filters: ListFilters, pageSize?: number): string {
  const pairs = filterPairs(filters).map(([key, value]): [string, string] =>
    key === 'priceMin' || key === 'priceMax' ? [key, String(Number(value) * 100)] : [key, value],
  );
  if (filters.page > 1) pairs.push(['page', String(filters.page)]);
  if (pageSize) pairs.push(['pageSize', String(pageSize)]);
  return new URLSearchParams(pairs).toString();
}

/** Changing a filter goes back to page 1; only a page change keeps the page. */
export function withChange(filters: ListFilters, change: Partial<ListFilters>): ListFilters {
  const next = { ...filters, page: 1, ...change };
  for (const key of Object.keys(next) as (keyof ListFilters)[]) {
    if (next[key] === undefined) delete next[key];
  }
  return next;
}

export const hasAnyFilter = (filters: ListFilters): boolean => filterPairs(filters).length > 0;

export const stageName = (age: number): string =>
  AGE_STAGES.find((stage) => stage.minAge === age)?.name ?? '';

type PlayerChoice = (typeof PLAYER_CHOICES)[number];

/** The picker choice the filters currently match, if any. */
export function playersChoice(filters: ListFilters): PlayerChoice | undefined {
  return PLAYER_CHOICES.find((option) =>
    option.key === '5+'
      ? filters.playersMin === 5 && filters.playersMax === undefined
      : option.min === filters.playersMin && option.max === filters.playersMax,
  );
}

/** What choosing a picker option changes. "5 or more" sets only a minimum. */
export function playersChange(choice: PlayerChoice | undefined): Partial<ListFilters> {
  if (!choice) return { playersMin: undefined, playersMax: undefined };
  return choice.key === '5+'
    ? { playersMin: 5, playersMax: undefined }
    : { playersMin: choice.min, playersMax: choice.max };
}
