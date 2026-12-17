import { STOCK_HOLD_MINUTES } from '@playpeak/shared';
import { Types, type Model } from 'mongoose';
import type { TransactionHandle } from '../../platform/database/database.port';
import { sessionOf } from '../../platform/database/mongo-database';
import type { ProductDoc, ProductHoldDoc } from './product.model';
import type { StockLine, StockOwner } from './product.repository';

const HOLD_MS = STOCK_HOLD_MINUTES * 60_000;

/** Units reserved right now, leaving out one shopper's own holds when their id is given. */
export function heldUnits(
  holds: readonly ProductHoldDoc[] | undefined,
  now: Date,
  exceptUserId?: string,
): number {
  return (holds ?? [])
    .filter((hold) => hold.until > now && String(hold.userId) !== exceptUserId)
    .reduce((sum, hold) => sum + hold.quantity, 0);
}

/** The holds that still count for other shoppers, as a database expression. */
const othersHolds = (now: Date, userId: Types.ObjectId) => ({
  $filter: {
    input: { $ifNull: ['$holds', []] },
    cond: { $and: [{ $gt: ['$$this.until', now] }, { $ne: ['$$this.userId', userId] }] },
  },
});

/** True when `quantity` units are left after other shoppers' holds, as a database expression. */
const freeFor = (now: Date, userId: Types.ObjectId, quantity: number) => ({
  $gte: [
    {
      $subtract: [
        '$stock',
        { $sum: { $map: { input: othersHolds(now, userId), in: '$$this.quantity' } } },
      ],
    },
    quantity,
  ],
});

/** Always in the same order, so two buyers of the same games meet on the first one, not crosswise. */
const inOrder = (lines: readonly StockLine[]) =>
  [...lines].sort((a, b) => a.productId.localeCompare(b.productId));

/**
 * The stock of a product and the reservations on it. Each check and its write are one conditional update,
 * so two shoppers in the same instant cannot both pass (spec 007, RZP-16).
 */
export class StockOperations {
  constructor(
    private readonly Product: Model<ProductDoc>,
    private readonly now: () => Date,
  ) {}

  async hold(lines: readonly StockLine[], owner: StockOwner, tx: TransactionHandle) {
    const now = this.now();
    const userId = new Types.ObjectId(owner.userId);
    const until = new Date(now.getTime() + HOLD_MS);
    for (const { productId, quantity } of inOrder(lines)) {
      const hold = { paymentId: new Types.ObjectId(owner.paymentId), userId, quantity, until };
      // Holds that ran out, and this shopper's earlier one, are dropped in the same write.
      const result = await this.Product.updateOne(
        {
          _id: new Types.ObjectId(productId),
          archived: false,
          $expr: freeFor(now, userId, quantity),
        },
        [{ $set: { holds: { $concatArrays: [othersHolds(now, userId), [hold]] } } }],
        { session: sessionOf(tx), updatePipeline: true, timestamps: false },
      );
      if (result.matchedCount !== 1) return productId;
    }
    return null;
  }

  async release(lines: readonly StockLine[], paymentId: string, tx?: TransactionHandle) {
    await this.Product.updateMany(
      { _id: { $in: lines.map((line) => new Types.ObjectId(line.productId)) } },
      { $pull: { holds: { paymentId: new Types.ObjectId(paymentId) } } },
      { session: sessionOf(tx), timestamps: false },
    );
  }

  async take(lines: readonly StockLine[], owner: StockOwner, tx: TransactionHandle) {
    const now = this.now();
    const paymentId = new Types.ObjectId(owner.paymentId);
    for (const { productId, quantity } of inOrder(lines)) {
      const result = await this.Product.updateOne(
        {
          _id: new Types.ObjectId(productId),
          archived: false,
          stock: { $gte: quantity },
          $or: [
            { holds: { $elemMatch: { paymentId, until: { $gt: now } } } },
            { $expr: freeFor(now, new Types.ObjectId(owner.userId), quantity) },
          ],
        },
        { $inc: { stock: -quantity }, $pull: { holds: { paymentId } } },
        { session: sessionOf(tx) },
      );
      if (result.modifiedCount !== 1) return false;
    }
    return true;
  }

  async giveBack(lines: readonly StockLine[], tx: TransactionHandle) {
    for (const line of lines) {
      await this.Product.updateOne(
        { _id: new Types.ObjectId(line.productId) },
        { $inc: { stock: line.quantity } },
        { session: sessionOf(tx) },
      );
    }
  }
}
