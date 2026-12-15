import { DEFAULT_CURRENCY, type CartProblem } from '@playpeak/shared';
import type { ProductStockRecord } from '../products';
import type { CartLineRecord } from './cart.repository';

export interface CartLineView {
  productId: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  quantity: number;
  priceMinor: number;
  priceSeenMinor: number;
  lineTotalMinor: number;
  stock: number;
  hasSmallParts: boolean;
  problems: CartProblem[];
}

export interface CartView {
  items: CartLineView[];
  totalMinor: number;
  currency: string;
  canCheckout: boolean;
}

export type ImageUrl = (key: string) => string;

/** What is wrong with one line right now. Out of stock and archived are the same to the shopper: not available. */
export function problemsFor(line: CartLineRecord, product: ProductStockRecord): CartProblem[] {
  if (product.archived || product.stock < 1) return ['UNAVAILABLE'];
  const problems: CartProblem[] = [];
  if (product.priceMinor !== line.priceSeenMinor) problems.push('PRICE_CHANGED');
  if (product.stock < line.quantity) problems.push('NOT_ENOUGH_STOCK');
  return problems;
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
    stock: product.stock,
    hasSmallParts: product.hasSmallParts,
    problems: problemsFor(line, product),
  };
}

/** Lines that cannot be bought stay in the list but are not counted in the total (SCREENS.md, Cart). */
export function toCartView(
  lines: readonly CartLineRecord[],
  products: ReadonlyMap<string, ProductStockRecord>,
  imageUrl: ImageUrl,
): CartView {
  const items = lines.flatMap((line) => {
    const product = products.get(line.productId);
    return product ? [toLine(line, product, imageUrl)] : [];
  });
  const totalMinor = items
    .filter((item) => !item.problems.includes('UNAVAILABLE'))
    .reduce((sum, item) => sum + item.lineTotalMinor, 0);
  return {
    items,
    totalMinor,
    currency: DEFAULT_CURRENCY,
    canCheckout: items.length > 0 && items.every((item) => item.problems.length === 0),
  };
}
