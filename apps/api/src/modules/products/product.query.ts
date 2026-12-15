import { Types } from 'mongoose';
import { escapeRegex } from '../../platform/database/escape-regex';
import type { ProductFilter } from './product.repository';

type Query = Record<string, unknown>;

/** Matching a name is a case-insensitive "contains" on the lower-case copy of the name (CAT-2). */
function searchPart({ q }: ProductFilter): Query {
  const text = q?.trim().toLowerCase();
  return text ? { nameSearch: { $regex: escapeRegex(text) } } : {};
}

/** Two ranges match when each starts before the other ends (PRD section 4). */
function playersPart({ playersMin, playersMax }: ProductFilter): Query {
  const part: Query = {};
  if (playersMax !== undefined) part.minPlayers = { $lte: playersMax };
  if (playersMin !== undefined) part.maxPlayers = { $gte: playersMin };
  return part;
}

function pricePart({ priceMin, priceMax }: ProductFilter): Query {
  if (priceMin === undefined && priceMax === undefined) return {};
  return {
    priceMinor: {
      ...(priceMin === undefined ? {} : { $gte: priceMin }),
      ...(priceMax === undefined ? {} : { $lte: priceMax }),
    },
  };
}

function categoryPart({ categoryId }: ProductFilter): Query {
  return categoryId ? { categoryId: new Types.ObjectId(categoryId) } : {};
}

/** The filters that do not depend on age or players, used by both the list and the closest games. */
export function otherFilters(filter: ProductFilter): Query {
  return { archived: false, ...searchPart(filter), ...pricePart(filter), ...categoryPart(filter) };
}

/** The full query for `GET /products` (CAT-1 to CAT-3). */
export function buildProductQuery(filter: ProductFilter): Query {
  const age = filter.age === undefined ? {} : { minAge: { $lte: filter.age } };
  return { ...otherFilters(filter), ...age, ...playersPart(filter) };
}

/** Closest minimum age first when an age is chosen, otherwise newest first (Q9: there is no sort control). */
export function productOrder(filter: ProductFilter): Record<string, 1 | -1> {
  return filter.age === undefined ? { createdAt: -1, _id: -1 } : { minAge: -1, name: 1, _id: 1 };
}

/** The chosen age or younger, but fewer players than wanted: most players first. */
export function fewerPlayersQuery(filter: ProductFilter): Query | null {
  if (filter.age === undefined || filter.playersMin === undefined) return null;
  return {
    ...otherFilters(filter),
    minAge: { $lte: filter.age },
    maxPlayers: { $lt: filter.playersMin },
  };
}

/** Right number of players, but for an older stage: youngest first. */
export function olderChildrenQuery(filter: ProductFilter): Query | null {
  const wantsPlayers = filter.playersMin !== undefined || filter.playersMax !== undefined;
  if (filter.age === undefined || !wantsPlayers) return null;
  return { ...otherFilters(filter), minAge: { $gt: filter.age }, ...playersPart(filter) };
}
