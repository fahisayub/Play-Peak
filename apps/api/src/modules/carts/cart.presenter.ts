import { DEFAULT_CURRENCY, type CartProblem, type DealStatus } from '@playpeak/shared';
import type { ProductStockRecord } from '../products';
import { priceCart } from './cart.pricing';
import type { CartLineRecord } from './cart.repository';

export interface CartLineView {
  productId: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  quantity: number;
  priceMinor: number;
  priceSeenMinor: number;
  /** Price times quantity, before any deal. */
  lineTotalMinor: number;
  /** What the deal takes off this line. 0 when none. */
  discountMinor: number;
  /** Whether the line counts toward the bundle deal (the right category and can be bought). */
  inDeal: boolean;
  stock: number;
  hasSmallParts: boolean;
  problems: CartProblem[];
}

export interface CartView {
  items: CartLineView[];
  /** What the lines that can be bought cost before any deal. */
  subtotalMinor: number;
  discountMinor: number;
  /** What will be paid. */
  totalMinor: number;
  deals: DealStatus[];
  currency: string;
  canCheckout: boolean;
}

export type ImageUrl = (key: string) => string;

/** What turning cart lines into a view needs besides the lines. */
export interface CartContext {
  products: ReadonlyMap<string, ProductStockRecord>;
  imageUrl: ImageUrl;
  /** The category the deal applies to, if the shop has it. */
  bundleCategoryId: string | null;
}

/** Units this shopper can buy now: the stock, less what other shoppers are paying for. */
export const freeUnits = (product: Pick<ProductStockRecord, 'stock' | 'reserved'>): number =>
  Math.max(0, product.stock - product.reserved);

/** Whether the line's units are short, and if so whether it is for good or only while others pay. */
function stockProblem(quantity: number, product: ProductStockRecord): CartProblem[] {
  const free = freeUnits(product);
  if (free >= quantity) return [];
  return [free > 0 && product.stock < quantity ? 'NOT_ENOUGH_STOCK' : 'RESERVED'];
}

/** What is wrong with one line right now. Out of stock and archived are the same to the shopper: not available. */
export function problemsFor(line: CartLineRecord, product: ProductStockRecord): CartProblem[] {
  if (product.archived || product.stock < 1) return ['UNAVAILABLE'];
  const problems: CartProblem[] = [];
  if (product.priceMinor !== line.priceSeenMinor) problems.push('PRICE_CHANGED');
  return [...problems, ...stockProblem(line.quantity, product)];
}

function toLine(
  line: CartLineRecord,
  product: ProductStockRecord,
  imageUrl: ImageUrl,
): CartLineView {
  return {
    productId: product.id,
    name: product.name,
    slug: product.slug,
    imageUrl: product.imageKey ? imageUrl(product.imageKey) : null,
    quantity: line.quantity,
    priceMinor: product.priceMinor,
    priceSeenMinor: line.priceSeenMinor,
    lineTotalMinor: product.priceMinor * line.quantity,
    discountMinor: 0,
    inDeal: false,
    stock: freeUnits(product),
    hasSmallParts: product.hasSmallParts,
    problems: problemsFor(line, product),
  };
}

/** Lines that cannot be bought stay in the list but are not counted in the total (docs/SCREENS.md, Cart). */
export function toCartView(lines: readonly CartLineRecord[], context: CartContext): CartView {
  const { products, imageUrl, bundleCategoryId } = context;
  const items = lines.flatMap((line) => {
    const product = products.get(line.productId);
    return product ? [toLine(line, product, imageUrl)] : [];
  });
  const buyable = items.filter((item) => !item.problems.includes('UNAVAILABLE'));
  const priced = priceCart(
    buyable.flatMap((item) => {
      const product = products.get(item.productId);
      return product ? [{ product, quantity: item.quantity }] : [];
    }),
    bundleCategoryId,
  );
  return {
    items: items.map((item) => ({
      ...item,
      discountMinor: priced.lineDiscounts[item.productId] ?? 0,
      inDeal:
        bundleCategoryId !== null &&
        products.get(item.productId)?.categoryId === bundleCategoryId &&
        !item.problems.includes('UNAVAILABLE'),
    })),
    subtotalMinor: priced.subtotalMinor,
    discountMinor: priced.discountMinor,
    totalMinor: priced.totalMinor,
    deals: [priced.deal],
    currency: DEFAULT_CURRENCY,
    canCheckout: items.length > 0 && items.every((item) => item.problems.length === 0),
  };
}
