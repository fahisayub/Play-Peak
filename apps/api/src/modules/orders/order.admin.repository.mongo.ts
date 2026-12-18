import type { OrderStatus } from '@playpeak/shared';
import { Types, type Connection } from 'mongoose';
import { defineOrderModel, type OrderDoc } from './order.model';
import type {
  AdminOrderRecord,
  AdminOrderRepository,
  AdminOrderRow,
} from './order.admin.repository';
import { toLineRecords, toPricingRecord } from './order.mapping';
import { sessionOf } from '../../platform/database/mongo-database';
import type { TransactionHandle } from '../../platform/database/database.port';

type Row = OrderDoc & { _id: Types.ObjectId; createdAt: Date };
const asRow = (doc: unknown): Row => doc as Row;

const ROW_FIELDS = 'orderNumber createdAt totalMinor currency status userId';

const toRow = (row: Row): AdminOrderRow => ({
  id: String(row._id),
  orderNumber: row.orderNumber,
  createdAt: row.createdAt,
  totalMinor: row.totalMinor,
  currency: row.currency,
  status: row.status,
  userId: String(row.userId),
});

const toOfPayment = (row: Row) => ({
  id: String(row._id),
  paymentId: String(row.paymentId),
  orderNumber: row.orderNumber,
  status: row.status,
});

function toRecord(doc: Row): AdminOrderRecord {
  return {
    ...toRow(doc),
    items: toLineRecords(doc.items),
    ...toPricingRecord(doc),
    address: { ...doc.address },
    statusHistory: doc.statusHistory.map(({ status, at }) => ({ status, at })),
    paymentId: String(doc.paymentId),
    paymentResult: {
      provider: doc.paymentResult.provider,
      ...(doc.paymentResult.providerRef ? { providerRef: doc.paymentResult.providerRef } : {}),
      ...(doc.paymentResult.method ? { method: doc.paymentResult.method } : {}),
      outcome: doc.paymentResult.outcome,
    },
  };
}

class MongoAdminOrderRepository implements AdminOrderRepository {
  private readonly Order;

  constructor(connection: Connection) {
    this.Order = defineOrderModel(connection);
  }

  async list({ status, cursor, limit }: { status?: OrderStatus; cursor?: string; limit: number }) {
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (cursor && Types.ObjectId.isValid(cursor)) filter._id = { $lt: new Types.ObjectId(cursor) };
    // One more than asked for, to know whether another page exists.
    const docs = await this.Order.find(filter, ROW_FIELDS)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .lean()
      .exec();
    const page = docs.slice(0, limit).map((doc) => toRow(asRow(doc)));
    return { items: page, nextCursor: docs.length > limit ? (page.at(-1)?.id ?? null) : null };
  }

  async findById(id: string) {
    if (!Types.ObjectId.isValid(id)) return null;
    const doc = await this.Order.findById(id).lean().exec();
    return doc ? toRecord(asRow(doc)) : null;
  }

  async advance({
    id,
    from,
    to,
    at,
  }: {
    id: string;
    from: OrderStatus;
    to: OrderStatus;
    at: Date;
  }) {
    if (!Types.ObjectId.isValid(id)) return null;
    const doc = await this.Order.findOneAndUpdate(
      { _id: id, status: from },
      { $set: { status: to }, $push: { statusHistory: { status: to, at } } },
      { returnDocument: 'after', lean: true },
    ).exec();
    return doc ? toRecord(asRow(doc)) : null;
  }

  async findByPaymentIds(paymentIds: readonly string[]) {
    const valid = paymentIds.filter((id) => Types.ObjectId.isValid(id));
    if (!valid.length) return [];
    const docs = await this.Order.find(
      { paymentId: { $in: valid.map((id) => new Types.ObjectId(id)) } },
      'orderNumber status paymentId',
    )
      .lean()
      .exec();
    return docs.map((doc) => toOfPayment(asRow(doc)));
  }

  async findByOrderNumber(orderNumber: string) {
    const doc = await this.Order.findOne({ orderNumber }, 'orderNumber status paymentId')
      .lean()
      .exec();
    return doc ? toOfPayment(asRow(doc)) : null;
  }

  async cancelOpen({ id, at }: { id: string; at: Date }, tx: TransactionHandle) {
    if (!Types.ObjectId.isValid(id)) return null;
    const doc = await this.Order.findOneAndUpdate(
      { _id: id, status: { $in: ['placed', 'packed'] } },
      { $set: { status: 'cancelled' }, $push: { statusHistory: { status: 'cancelled', at } } },
      { returnDocument: 'after', lean: true, session: sessionOf(tx) },
    ).exec();
    return doc ? toRecord(asRow(doc)) : null;
  }

  async orderedProductIds(ids: readonly string[]) {
    const valid = ids.filter((id) => Types.ObjectId.isValid(id));
    if (!valid.length) return [];
    const found = await this.Order.distinct('items.productId', {
      'items.productId': { $in: valid.map((id) => new Types.ObjectId(id)) },
    }).exec();
    const wanted = new Set(valid);
    return found.map(String).filter((id) => wanted.has(id));
  }
}

export const createMongoAdminOrderRepository = (connection: Connection): AdminOrderRepository =>
  new MongoAdminOrderRepository(connection);
