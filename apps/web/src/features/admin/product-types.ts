/** One product as the admin API returns it (`GET /admin/products`). */
export interface AdminProduct {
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
  /** Units other shoppers are paying for right now. */
  heldUnits?: number;
  hasSmallParts: boolean;
  images: AdminPicture[];
  archived: boolean;
  hasOrders: boolean;
  version: number;
  updatedAt: string;
}

export interface AdminPicture {
  key: string;
  url: string;
  alt: string;
}
