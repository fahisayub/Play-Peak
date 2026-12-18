import { BUNDLE_DEAL, priceBundleDeal, type DealLine, type DealPrice } from '@playpeak/shared';
import type { CategoryRepository } from '../categories';
import type { ProductStockRecord } from '../products';

/** A line that can be bought, with the product it is for. */
export interface PricedEntry {
  product: ProductStockRecord;
  quantity: number;
}

/** The id of the category the deal applies to, or null when the shop has no such category (so no deal applies). */
export type BundleCategoryId = () => Promise<string | null>;

/**
 * Finds the deal's category by its address, which never changes (docs/DATA-MODEL.md). A found id is kept for good:
 * a category can only be removed when it holds no products. Not finding it is not kept, so adding it later works.
 */
export function createBundleCategoryId(
  categories: Pick<CategoryRepository, 'findBySlug'>,
): BundleCategoryId {
  let known: string | null = null;
  return async () => {
    if (known) return known;
    known = (await categories.findBySlug(BUNDLE_DEAL.categorySlug))?.id ?? null;
    return known;
  };
}

export function toDealLines(
  entries: readonly PricedEntry[],
  bundleCategoryId: string | null,
): DealLine[] {
  return entries.map(({ product, quantity }) => ({
    productId: product.id,
    unitPriceMinor: product.priceMinor,
    quantity,
    eligible: bundleCategoryId !== null && product.categoryId === bundleCategoryId,
  }));
}

/** The one place the server prices a cart: the cart screen and the payment both call it, so they cannot differ. */
export function priceCart(
  entries: readonly PricedEntry[],
  bundleCategoryId: string | null,
): DealPrice {
  return priceBundleDeal(toDealLines(entries, bundleCategoryId));
}
