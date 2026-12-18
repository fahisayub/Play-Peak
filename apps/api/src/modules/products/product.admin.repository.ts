import type { ProductImageInput, ProductInput, ProductRecord } from './product.repository';

/** A product as the admin sees it: everything, archived or not, with the number to check a save against. */
export interface AdminProductRecord extends ProductRecord {
  archived: boolean;
  version: number;
  /** Units other shoppers are paying for right now. */
  heldUnits: number;
}

export interface AdminProductFilter {
  /** Part of the name, or of the SKU. */
  q?: string;
  categoryId?: string;
  /** Left out: both kinds are listed. */
  archived?: boolean;
}

/** The fields an edit may change. Derived fields (`minAge`, the lower-case name, `slug`) are never in here. */
export type ProductChanges = Partial<Omit<ProductInput, 'slug'>>;

/** One save: the product, the version the admin read, what changed, and who saved it. */
export interface ProductEdit {
  id: string;
  version: number;
  changes: ProductChanges;
  /** When `changes` holds a stock: the stock the admin read. The stock is changed only if it is still that. */
  expectedStock?: number;
  adminId: string;
}

export type ProductCreated =
  | { outcome: 'saved'; product: AdminProductRecord }
  | { outcome: 'duplicate'; field: 'sku' | 'gtin' };

export type ProductSaved =
  | { outcome: 'saved'; product: AdminProductRecord }
  | { outcome: 'duplicate'; field: 'sku' | 'gtin' }
  | { outcome: 'stale' }
  /** The stock moved (a sale, a cancel, someone else's edit) since the admin read it. */
  | { outcome: 'stale_stock'; stock: number }
  | { outcome: 'not_found' };

export interface AdminProductRepository {
  /** Newest first. */
  list(
    filter: AdminProductFilter,
    paging: { page: number; pageSize: number },
  ): Promise<{ items: AdminProductRecord[]; total: number }>;
  /** A malformed id is simply not found. */
  findById(id: string): Promise<AdminProductRecord | null>;
  /** Makes the address from the name and adds "-2", "-3" when it is taken. `slug` in the input is ignored. */
  create(input: Omit<ProductInput, 'slug'>, adminId: string): Promise<ProductCreated>;
  /** Saves only if the stored version is still `version`, and raises it by one. */
  update(edit: ProductEdit): Promise<ProductSaved>;
  /** Returns the pictures it had, or null if there was no such product. */
  remove(id: string): Promise<ProductImageInput[] | null>;
  /** Archives or restores. Returns the product, or null if there was none. */
  setArchived(id: string, archived: boolean, adminId: string): Promise<AdminProductRecord | null>;
}
