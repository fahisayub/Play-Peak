import { Types, type Connection } from 'mongoose';
import { sessionOf } from '../../platform/database/mongo-database';
import { defineOrderModel, type OrderDoc } from './order.model';
import type {
  NewOrder,
  OrderRecord,
  OrderRepository,
  OrderSummaryRecord,
} from './order.repository';
import type { TransactionHandle } from '../../platform/database/database.port';
import { toLineRecords, toPricingRecord } from './order.mapping';

type Row = OrderDoc & { _id: Types.ObjectId; createdAt: Date };

/** Lean reads are plain objects: Mongoose does not type the timestamps it adds, so say what is there. */
const asRow = (doc: unknown): Row => doc as Row;

const SUMMARY_FIELDS = 'orderNumber createdAt totalMinor currency status';
const oid = (id: string) => new Types.ObjectId(id);

function toSummary(row: Row): OrderSummaryRecord {
  return {
    id: String(row._id),
    orderNumber: row.orderNumber,
    createdAt: row.createdAt,
    totalMinor: row.totalMinor,
    currency: row.currency,
    status: row.status,
  };
}

function toRecord(doc: Row): OrderRecord {
  return {
    id: String(doc._id),
    orderNumber: doc.orderNumber,
    userId: String(doc.userId),
    items: toLineRecords(doc.items),
    ...toPricingRecord(doc),
    totalMinor: doc.totalMinor,
    currency: doc.currency,
    address: { ...doc.address },
    status: doc.status,
    statusHistory: doc.statusHistory.map(({ status, at }) => ({ status, at })),
    paymentId: String(doc.paymentId),
    ...(doc.paymentResult.method ? { paymentMethod: doc.paymentResult.method } : {}),
    createdAt: doc.createdAt,
  };
}

class MongoOrderRepository implements OrderRepository {
  private readonly Order;

  constructor(connection: Connection) {
    this.Order = defineOrderModel(connection);
  }

  async create(order: NewOrder, tx: TransactionHandle) {
    const { userId, paymentId, items, placedAt, giftWrap, ...rest } = order;
    const [doc] = await this.Order.create(
      [
        {
          ...rest,
          ...(giftWrap ? { giftWrap } : {}),
          userId: oid(userId),
          paymentId: oid(paymentId),
          items: items.map((line) => ({ ...line, productId: oid(line.productId) })),
          status: 'placed',
          statusHistory: [{ status: 'placed', at: placedAt }],
        },
      ],
      { session: sessionOf(tx) },
    );
    if (!doc) throw new Error('The order was not saved.');
    return toRecord(asRow(doc.toObject()));
  }

  async findByPaymentId(paymentId: string) {
    const doc = await this.Order.findOne({ paymentId: oid(paymentId) })
      .lean()
      .exec();
    return doc ? toRecord(asRow(doc)) : null;
  }

  async findOwned(userId: string, id: string) {
    const doc = await this.Order.findOne({ _id: oid(id), userId: oid(userId) })
      .lean()
      .exec();
    return doc ? toRecord(asRow(doc)) : null;
  }

  async listOwned(userId: string, { page, pageSize }: { page: number; pageSize: number }) {
    const filter = { userId: oid(userId) };
    const [docs, total] = await Promise.all([
      this.Order.find(filter, SUMMARY_FIELDS)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean()
        .exec(),
      this.Order.countDocuments(filter).exec(),
    ]);
    return { total, items: docs.map((doc) => toSummary(asRow(doc))) };
  }

  async findDeliveredOrderId(userId: string, productId: string) {
    const doc = await this.Order.findOne(
      { userId: oid(userId), status: 'delivered', 'items.productId': oid(productId) },
      '_id',
    )
      .sort({ _id: -1 })
      .lean()
      .exec();
    return doc ? String(doc._id) : null;
  }

  async cancelIfPlaced(who: { userId: string; id: string; at: Date }, tx: TransactionHandle) {
    const doc = await this.Order.findOneAndUpdate(
      { _id: oid(who.id), userId: oid(who.userId), status: 'placed' },
      {
        $set: { status: 'cancelled' },
        $push: { statusHistory: { status: 'cancelled', at: who.at } },
      },
      { returnDocument: 'after', lean: true, session: sessionOf(tx) },
    ).exec();
    return doc ? toRecord(asRow(doc)) : null;
  }
}

/** A class, so each method is its own function under the 50-line limit (docs/RULES.md §2). */
export const createMongoOrderRepository = (connection: Connection): OrderRepository =>
  new MongoOrderRepository(connection);
