import { AppError } from '../../platform/http/app-error';
import type { ProductRepository, ProductStockRecord } from '../products';
import type { BundleCategoryId } from './cart.pricing';
import { toCartView, type CartView, type ImageUrl } from './cart.presenter';
import { suggestSecondGame, type SuggestionsView } from './cart.suggestions';
import type { CartLineRecord, CartRepository } from './cart.repository';

export interface CartServiceDeps {
  carts: CartRepository;
  products: Pick<ProductRepository, 'findStockByIds' | 'search'>;
  imageUrl: ImageUrl;
  bundleCategoryId: BundleCategoryId;
}

export interface CartService {
  get(userId: string): Promise<CartView>;
  count(userId: string): Promise<number>;
  /** Sets the quantity and records today's price as the one the shopper has seen. */
  setItem(userId: string, productId: string, quantity: number): Promise<CartView>;
  removeItem(userId: string, productId: string): Promise<CartView>;
  clear(userId: string): Promise<CartView>;
  /** Board games that suit the same children as the one game in the cart, for the bundle deal (spec 003). */
  suggestions(userId: string): Promise<SuggestionsView>;
}

/** The lines and what is known about their products, read together so a cart never costs a query per line. */
export async function loadCart(
  {
    carts,
    products,
  }: { carts: CartRepository; products: Pick<ProductRepository, 'findStockByIds'> },
  userId: string,
): Promise<{ lines: CartLineRecord[]; byId: Map<string, ProductStockRecord> }> {
  const lines = await carts.lines(userId);
  const found = await products.findStockByIds(lines.map((line) => line.productId));
  return { lines, byId: new Map(found.map((product) => [product.id, product])) };
}

export function createCartService(deps: CartServiceDeps): CartService {
  const { carts, products, imageUrl, bundleCategoryId } = deps;

  async function view(userId: string): Promise<CartView> {
    const { lines, byId } = await loadCart(deps, userId);
    const gone = lines.filter((line) => !byId.has(line.productId)).map((line) => line.productId);
    // A product an admin deleted cannot be shown or removed from the screen, so it is dropped here.
    if (gone.length) await carts.removeLines(userId, gone);
    return toCartView(lines, {
      products: byId,
      imageUrl,
      bundleCategoryId: await bundleCategoryId(),
    });
  }

  return {
    get: view,

    async count(userId) {
      const lines = await carts.lines(userId);
      return lines.reduce((sum, line) => sum + line.quantity, 0);
    },

    async setItem(userId, productId, quantity) {
      const [product] = await products.findStockByIds([productId]);
      if (!product) throw new AppError('NOT_FOUND', "We couldn't find that game.");
      if (product.archived || product.stock < 1)
        throw new AppError('PRODUCT_UNAVAILABLE', 'This game is not available now.');
      if (quantity > product.stock)
        throw new AppError('OUT_OF_STOCK', `Only ${product.stock} left. Choose fewer.`);
      const saved = await carts.setLine(userId, {
        productId,
        quantity,
        priceSeenMinor: product.priceMinor,
      });
      if (!saved)
        throw new AppError('LIMIT_REACHED', 'Your cart is full. Remove a game to add another.');
      return view(userId);
    },

    async removeItem(userId, productId) {
      await carts.removeLines(userId, [productId]);
      return view(userId);
    },

    async clear(userId) {
      await carts.clear(userId);
      return view(userId);
    },

    async suggestions(userId) {
      return suggestSecondGame(deps, await loadCart(deps, userId));
    },
  };
}
