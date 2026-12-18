import { Types, type Connection } from 'mongoose';
import { CART_LIMITS } from '@playpeak/shared';
import type { TransactionHandle } from '../../platform/database/database.port';
import { sessionOf } from '../../platform/database/mongo-database';
import type { CartLineRecord, CartRepository } from './cart.repository';
import { defineCartModel } from './cart.model';

const DUPLICATE_KEY = 11000;
const lastSlot = `items.${CART_LIMITS.lines - 1}`;

const isDuplicateKey = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  (error as { code?: number }).code === DUPLICATE_KEY;

class MongoCartRepository implements CartRepository {
  private readonly Cart;

  constructor(connection: Connection) {
    this.Cart = defineCartModel(connection);
  }

  private async changeExisting(user: Types.ObjectId, line: CartLineRecord): Promise<boolean> {
    const result = await this.Cart.updateOne(
      { userId: user, 'items.productId': new Types.ObjectId(line.productId) },
      {
        $set: { 'items.$.quantity': line.quantity, 'items.$.priceSeenMinor': line.priceSeenMinor },
      },
    );
    return result.matchedCount === 1;
  }

  async lines(userId: string) {
    const cart = await this.Cart.findOne({ userId: new Types.ObjectId(userId) })
      .lean()
      .exec();
    return (cart?.items ?? []).map((item) => ({
      productId: String(item.productId),
      quantity: item.quantity,
      priceSeenMinor: item.priceSeenMinor,
    }));
  }

  async setLine(userId: string, line: CartLineRecord) {
    const user = new Types.ObjectId(userId);
    const product = new Types.ObjectId(line.productId);
    // Two tries: a second tab adding the same game at the same moment can win the first insert.
    for (let attempt = 0; attempt < 2; attempt++) {
      if (await this.changeExisting(user, line)) return true;
      try {
        const added = await this.Cart.updateOne(
          { userId: user, 'items.productId': { $ne: product }, [lastSlot]: { $exists: false } },
          {
            $push: {
              items: {
                productId: product,
                quantity: line.quantity,
                priceSeenMinor: line.priceSeenMinor,
              },
            },
          },
          { upsert: true },
        );
        if (added.matchedCount === 1 || added.upsertedCount === 1) return true;
      } catch (error) {
        // The cart exists but did not match: it is full, or the line appeared a moment ago.
        if (!isDuplicateKey(error)) throw error;
      }
    }
    return false;
  }

  async removeLines(userId: string, productIds: readonly string[], tx?: TransactionHandle) {
    if (!productIds.length) return;
    await this.Cart.updateOne(
      { userId: new Types.ObjectId(userId) },
      { $pull: { items: { productId: { $in: productIds.map((id) => new Types.ObjectId(id)) } } } },
      { session: sessionOf(tx) },
    );
  }

  async clear(userId: string, tx?: TransactionHandle) {
    await this.Cart.updateOne(
      { userId: new Types.ObjectId(userId) },
      { $set: { items: [] } },
      tx ? { session: sessionOf(tx) } : {},
    );
  }
}

/** A class, so each method is its own function under the 50-line limit (docs/RULES.md §2). */
export const createMongoCartRepository = (connection: Connection): CartRepository =>
  new MongoCartRepository(connection);
