import type { ProductRecord, ProductSummaryRecord } from './product.repository';
import type { CategoryView } from '../categories';

/** One product as the list and the cards show it (docs/API.md section 3). */
export interface ProductCard {
  id: string;
  slug: string;
  name: string;
  priceMinor: number;
  currency: string;
  imageUrl: string | null;
  minAge: number;
  minPlayers: number;
  maxPlayers: number;
  playTimeMin: number;
  playTimeMax: number;
  hasSmallParts: boolean;
  inStock: boolean;
  ratingAverage: number | null;
  ratingCount: number;
  /** For the sitemap's last-modified date (docs/SEO.md section 7). */
  updatedAt: string;
}

export interface ProductPicture {
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface ProductDetail extends ProductCard {
  description: string;
  brand: string;
  sku: string;
  gtin?: string;
  countryOfOrigin: string;
  boxAge: number;
  images: ProductPicture[];
  stock: number;
  category: { name: string; slug: string };
}

export type ImageUrl = (key: string) => string;

/** One decimal, and none at all until there is a review, so a card never shows an invented rating. */
export const ratingAverage = (count: number, sum: number): number | null =>
  count > 0 ? Math.round((sum / count) * 10) / 10 : null;

export function toCard(record: ProductSummaryRecord, imageUrl: ImageUrl): ProductCard {
  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    priceMinor: record.priceMinor,
    currency: record.currency,
    imageUrl: record.imageKey ? imageUrl(record.imageKey) : null,
    minAge: record.minAge,
    minPlayers: record.minPlayers,
    maxPlayers: record.maxPlayers,
    playTimeMin: record.playTimeMin,
    playTimeMax: record.playTimeMax,
    hasSmallParts: record.hasSmallParts,
    inStock: record.stock > 0,
    ratingAverage: ratingAverage(record.ratingCount, record.ratingSum),
    ratingCount: record.ratingCount,
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function toDetail(
  record: ProductRecord,
  category: CategoryView,
  imageUrl: ImageUrl,
): ProductDetail {
  return {
    ...toCard(record, imageUrl),
    description: record.description,
    brand: record.brand,
    sku: record.sku,
    ...(record.gtin ? { gtin: record.gtin } : {}),
    countryOfOrigin: record.countryOfOrigin,
    boxAge: record.boxAge,
    images: record.images.map(({ key, ...rest }) => ({ url: imageUrl(key), ...rest })),
    stock: record.stock,
    category: { name: category.name, slug: category.slug },
  };
}
