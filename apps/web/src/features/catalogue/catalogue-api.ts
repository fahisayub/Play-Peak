import { cache } from 'react';
import { publicFetch } from '@/lib/api/public-fetch';
import type {
  CategoryData,
  ClosestData,
  PageMeta,
  ProductCardData,
  ProductDetailData,
} from './catalogue-types';
import { toApiQuery, type ListFilters } from './list-filters';

/** The shop's data could not be loaded. Pages show a short message and a retry, never this text. */
export class CatalogueUnavailableError extends Error {
  constructor(path: string, status?: number) {
    super(`The catalogue could not be read: ${path}${status ? ` (${status})` : ''}`);
    this.name = 'CatalogueUnavailableError';
  }
}

async function read<T>(path: string): Promise<{ data: T; meta?: PageMeta } | null> {
  let response: Response;
  try {
    response = await publicFetch(path);
  } catch {
    throw new CatalogueUnavailableError(path);
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new CatalogueUnavailableError(path, response.status);
  return (await response.json()) as { data: T; meta?: PageMeta };
}

export interface ProductPageData {
  items: ProductCardData[];
  meta: PageMeta;
}

export async function fetchProducts(
  filters: ListFilters,
  pageSize?: number,
): Promise<ProductPageData> {
  const query = toApiQuery(filters, pageSize);
  const body = await read<ProductCardData[]>(`/api/v1/products${query ? `?${query}` : ''}`);
  if (!body?.meta) throw new CatalogueUnavailableError('/api/v1/products');
  return { items: body.data, meta: body.meta };
}

/** `null` when the product does not exist or is archived. */
export const fetchProduct = cache(async (slug: string): Promise<ProductDetailData | null> => {
  const body = await read<ProductDetailData>(`/api/v1/products/${encodeURIComponent(slug)}`);
  return body?.data ?? null;
});

/** Read once per request, so a page and its metadata share one call. */
export const fetchCategories = cache(async (): Promise<CategoryData[]> => {
  const body = await read<CategoryData[]>('/api/v1/categories');
  if (!body) throw new CatalogueUnavailableError('/api/v1/categories');
  return body.data;
});

/** Games that nearly fit, for the empty result screen. Paging does not apply. */
export async function fetchClosest(filters: ListFilters): Promise<ClosestData> {
  const query = toApiQuery({ ...filters, page: 1 });
  const body = await read<ClosestData>(`/api/v1/products/closest${query ? `?${query}` : ''}`);
  if (!body) throw new CatalogueUnavailableError('/api/v1/products/closest');
  return body.data;
}
