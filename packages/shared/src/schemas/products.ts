import { z } from 'zod';
import { STAGE_AGES } from '../age-stages';
import { PAGE_SIZES, TEXT_LIMITS } from '../limits';
import { PLAYERS_MAX, PLAYERS_MIN } from '../players';
import { pageQuery, queryInt } from './common';

const stageAge = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.coerce
    .number()
    .refine((age) => (STAGE_AGES as readonly number[]).includes(age), 'Choose 3, 5, 8 or 12.')
    .optional(),
);

/** `GET /products`: filters combine with AND (CAT-1 to CAT-3). */
export const productsQuery = pageQuery(PAGE_SIZES.products.default, PAGE_SIZES.products.max).extend(
  {
    q: z.string().trim().max(TEXT_LIMITS.searchQuery).optional(),
    age: stageAge,
    playersMin: queryInt(PLAYERS_MIN, PLAYERS_MAX),
    playersMax: queryInt(PLAYERS_MIN, PLAYERS_MAX),
    category: z.string().trim().max(60).optional(),
    priceMin: queryInt(0, 100_000_000),
    priceMax: queryInt(0, 100_000_000),
  },
);

/** `GET /products/closest`: the same filters, without paging. Used by the empty result screen (Q43). */
export const closestProductsQuery = productsQuery.omit({ page: true, pageSize: true });

export const productSlugParams = z.object({ slug: z.string().trim().min(1).max(120) });

export const reviewsQuery = pageQuery(PAGE_SIZES.reviews.default, PAGE_SIZES.reviews.max);

export type ProductsQuery = z.infer<typeof productsQuery>;
export type ClosestProductsQuery = z.infer<typeof closestProductsQuery>;
