export interface ProductImageInput {
  key: string;
  alt: string;
  width?: number;
  height?: number;
}

/** What an admin or the seed supplies. `minAge`, `nameSearch`, `version` and rating totals are set here, never sent in. */
export interface ProductInput {
  name: string;
  slug: string;
  description: string;
  brand: string;
  sku: string;
  gtin?: string;
  countryOfOrigin?: string;
  categoryId: string;
  boxAge: number;
  minPlayers: number;
  maxPlayers: number;
  playTimeMin: number;
  playTimeMax: number;
  priceMinor: number;
  stock: number;
  images: ProductImageInput[];
  hasSmallParts: boolean;
}

export interface ProductRepository {
  /**
   * Adds the product unless one with this SKU exists, and never changes an existing one, so running
   * the seed again cannot undo an admin's edit. Returns whether it was added.
   */
  addIfMissing(input: ProductInput): Promise<boolean>;
}
