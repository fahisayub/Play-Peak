/** What `GET /products` returns for one card (docs/API.md section 3). */
export interface ProductCardData {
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
  /** The last change, for the sitemap. */
  updatedAt: string;
}

export interface ProductPicture {
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface ProductDetailData extends ProductCardData {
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

export interface CategoryData {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface PageMeta {
  total: number;
  page: number;
  pageCount: number;
}

export interface ClosestData {
  fewerPlayers: ProductCardData[];
  olderChildren: ProductCardData[];
}
