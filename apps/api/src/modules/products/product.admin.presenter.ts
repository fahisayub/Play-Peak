import type { AdminProductRecord } from './product.admin.repository';
import type { ImageUrl } from './product.presenter';

/** One product as the admin screens read it. Pictures carry their key, so a save can send them back. */
export interface AdminProductView {
  id: string;
  slug: string;
  name: string;
  brand: string;
  sku: string;
  gtin?: string;
  countryOfOrigin: string;
  description: string;
  categoryId: string;
  categoryName: string;
  boxAge: number;
  minAge: number;
  minPlayers: number;
  maxPlayers: number;
  playTimeMin: number;
  playTimeMax: number;
  priceMinor: number;
  currency: string;
  stock: number;
  /** Units other shoppers are paying for right now (spec 007, edge case 41). */
  heldUnits: number;
  hasSmallParts: boolean;
  images: { key: string; url: string; alt: string; width?: number; height?: number }[];
  archived: boolean;
  /** Set when the game was ever ordered, which decides between deleting and archiving. */
  hasOrders: boolean;
  version: number;
  updatedAt: string;
}

export function toAdminView(
  record: AdminProductRecord,
  extras: { categoryName: string; hasOrders: boolean },
  imageUrl: ImageUrl,
): AdminProductView {
  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    brand: record.brand,
    sku: record.sku,
    ...(record.gtin ? { gtin: record.gtin } : {}),
    countryOfOrigin: record.countryOfOrigin,
    description: record.description,
    categoryId: record.categoryId,
    categoryName: extras.categoryName,
    boxAge: record.boxAge,
    minAge: record.minAge,
    minPlayers: record.minPlayers,
    maxPlayers: record.maxPlayers,
    playTimeMin: record.playTimeMin,
    playTimeMax: record.playTimeMax,
    priceMinor: record.priceMinor,
    currency: record.currency,
    stock: record.stock,
    heldUnits: record.heldUnits,
    hasSmallParts: record.hasSmallParts,
    images: record.images.map((image) => ({ ...image, url: imageUrl(image.key) })),
    archived: record.archived,
    hasOrders: extras.hasOrders,
    version: record.version,
    updatedAt: record.updatedAt.toISOString(),
  };
}
