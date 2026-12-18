import type { TransactionHandle } from '../../platform/database/database.port';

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

/** Everything a shopper can narrow by. Filters combine with AND (CAT-3). */
export interface ProductFilter {
  q?: string;
  /** The chosen stage (3, 5, 8 or 12): products from this stage or younger match. */
  age?: number;
  playersMin?: number;
  playersMax?: number;
  categoryId?: string;
  priceMin?: number;
  priceMax?: number;
}

export interface ProductSummaryRecord {
  id: string;
  slug: string;
  name: string;
  priceMinor: number;
  currency: string;
  /** The first picture's key, or none. */
  imageKey?: string;
  minAge: number;
  minPlayers: number;
  maxPlayers: number;
  playTimeMin: number;
  playTimeMax: number;
  hasSmallParts: boolean;
  /** Units free to buy now: the stock, less what shoppers are paying for. */
  stock: number;
  ratingCount: number;
  ratingSum: number;
  updatedAt: Date;
}

export interface ProductRecord extends ProductSummaryRecord {
  description: string;
  brand: string;
  sku: string;
  gtin?: string;
  countryOfOrigin: string;
  boxAge: number;
  categoryId: string;
  images: ProductImageInput[];
}

export interface ProductPage {
  items: ProductSummaryRecord[];
  total: number;
}

export interface ClosestRecords {
  /** The chosen age or younger, but too few players. Most players first. */
  fewerPlayers: ProductSummaryRecord[];
  /** The right number of players, but made for older children. Youngest first. */
  olderChildren: ProductSummaryRecord[];
}

/** What the cart and checkout need about a product, archived or not. */
export interface ProductStockRecord {
  id: string;
  slug: string;
  name: string;
  sku: string;
  priceMinor: number;
  currency: string;
  imageKey?: string;
  hasSmallParts: boolean;
  stock: number;
  /** Units of that stock which other shoppers are paying for right now. */
  reserved: number;
  archived: boolean;
  /** Which category it is in, for deals that apply to one category. */
  categoryId: string;
  /** What the cart needs to suggest a second game that suits the same children (spec 003). */
  minAge: number;
  minPlayers: number;
  maxPlayers: number;
}

export interface StockLine {
  productId: string;
  quantity: number;
}

/** Whose payment the units are for. */
export interface StockOwner {
  paymentId: string;
  userId: string;
}

export interface ProductRepository {
  /**
   * Adds the product unless one with this SKU exists, and never changes an existing one, so running
   * the seed again cannot undo an admin's edit. Returns whether it was added.
   */
  addIfMissing(input: ProductInput): Promise<boolean>;
  /** Archived products never appear. With an age, the closest minimum age comes first; otherwise newest first. */
  search(filter: ProductFilter, paging: { page: number; pageSize: number }): Promise<ProductPage>;
  /** Archived products are not found. */
  findBySlug(slug: string): Promise<ProductRecord | null>;
  /** Up to `limit` of each kind, for the empty result screen (Q43). Other filters stay applied. */
  findClosest(filter: ProductFilter, limit: number): Promise<ClosestRecords>;
  /**
   * Archived products are included, so the cart can say why a line cannot be bought. Unknown ids are skipped.
   * With a shopper's id, that shopper's own holds are not counted as reserved.
   */
  findStockByIds(ids: readonly string[], forUserId?: string): Promise<ProductStockRecord[]>;
  /**
   * Reserves every line for this payment for a while, replacing any hold the same shopper had on those products.
   * Returns the id of the first product with too few free units, or null when all are held. After an id comes
   * back the caller must abort the transaction, so no line stays held.
   */
  holdStock(
    lines: readonly StockLine[],
    owner: StockOwner,
    tx: TransactionHandle,
  ): Promise<string | null>;
  /** Lets go of whatever this payment was holding. Safe to call when it holds nothing. */
  releaseStock(
    lines: readonly StockLine[],
    paymentId: string,
    tx?: TransactionHandle,
  ): Promise<void>;
  /**
   * Turns the payment's holds into a sale: takes the stock for every line, or returns false at the first line
   * that is archived or short, and the caller must then abort the transaction. A payment whose hold has run out
   * gets only units nobody else is holding. Never goes below zero (CHK-2).
   */
  takeStock(
    lines: readonly StockLine[],
    owner: StockOwner,
    tx: TransactionHandle,
  ): Promise<boolean>;
  /** How many products (archived too) each category holds, by category id. */
  countsByCategory(): Promise<Record<string, number>>;
  /**
   * Changes the rating totals by these amounts, in the caller's transaction, so they always match the published
   * reviews (REV-3). Never goes below zero. Returns false when there is no such product.
   */
  adjustRating(
    productId: string,
    change: { count: number; sum: number },
    tx: TransactionHandle,
  ): Promise<boolean>;
  /** Puts stock back after a cancelled order. */
  returnStock(lines: readonly StockLine[], tx: TransactionHandle): Promise<void>;
}
