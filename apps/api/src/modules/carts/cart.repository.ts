import type { TransactionHandle } from '../../platform/database/database.port';

export interface CartLineRecord {
  productId: string;
  quantity: number;
  priceSeenMinor: number;
}

/** Every call is for one person's cart: the user id is part of every query (docs/ARCHITECTURE.md §3). */
export interface CartRepository {
  lines(userId: string): Promise<CartLineRecord[]>;
  /**
   * Sets one line, adding it if it is new, and returns `false` when a new line would be the 51st.
   * Safe to repeat: the same call leaves the same cart (docs/API.md §4).
   */
  setLine(userId: string, line: CartLineRecord): Promise<boolean>;
  removeLines(userId: string, productIds: readonly string[], tx?: TransactionHandle): Promise<void>;
  /** With a transaction when the cart is emptied as part of something larger, such as closing an account. */
  clear(userId: string, tx?: TransactionHandle): Promise<void>;
}
