import type { ClosestProductsQuery, ProductsQuery } from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import { toCategoryView, type CategoryRepository } from '../categories';
import {
  toCard,
  toDetail,
  type ImageUrl,
  type ProductCard,
  type ProductDetail,
} from './product.presenter';
import type { ProductFilter, ProductRepository } from './product.repository';

export interface ProductServiceDeps {
  products: ProductRepository;
  categories: CategoryRepository;
  imageUrl: ImageUrl;
}

export interface ProductListResult {
  items: ProductCard[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ClosestResult {
  fewerPlayers: ProductCard[];
  olderChildren: ProductCard[];
}

export interface ProductService {
  list(query: ProductsQuery): Promise<ProductListResult>;
  get(slug: string): Promise<ProductDetail>;
  closest(query: ClosestProductsQuery): Promise<ClosestResult>;
}

/** How many games each heading of the empty result screen shows (docs/SCREENS.md, Q43). */
const CLOSEST_LIMIT = 3;

/** Turns a request into a filter. A category slug that does not exist matches nothing, so it gives `null`. */
async function toFilter(
  categories: CategoryRepository,
  query: ClosestProductsQuery,
): Promise<ProductFilter | null> {
  const { category, ...rest } = query;
  if (!category) return rest;
  const found = await categories.findBySlug(category);
  return found ? { ...rest, categoryId: found.id } : null;
}

export function createProductService(deps: ProductServiceDeps): ProductService {
  const { products, categories, imageUrl } = deps;
  return {
    async list(query) {
      const { page, pageSize, ...rest } = query;
      const filter = await toFilter(categories, rest);
      const found = filter ? await products.search(filter, { page, pageSize }) : null;
      return {
        items: (found?.items ?? []).map((record) => toCard(record, imageUrl)),
        total: found?.total ?? 0,
        page,
        pageSize,
      };
    },

    async get(slug) {
      const record = await products.findBySlug(slug);
      const category = record ? await categories.findById(record.categoryId) : null;
      if (!record || !category) throw new AppError('NOT_FOUND', 'We could not find that product.');
      return toDetail(record, toCategoryView(category), imageUrl);
    },

    async closest(query) {
      const filter = await toFilter(categories, query);
      const found = filter ? await products.findClosest(filter, CLOSEST_LIMIT) : null;
      return {
        fewerPlayers: (found?.fewerPlayers ?? []).map((record) => toCard(record, imageUrl)),
        olderChildren: (found?.olderChildren ?? []).map((record) => toCard(record, imageUrl)),
      };
    },
  };
}
