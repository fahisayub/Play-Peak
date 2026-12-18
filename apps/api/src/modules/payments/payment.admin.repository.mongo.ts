import { Types, type Connection, type QueryFilter } from 'mongoose';
import { definePaymentModel, type PaymentDoc } from './payment.model';
import { toPaymentRecord, type PaymentRow } from './payment.mapping.repository.mongo';
import type { AdminPaymentFilter, PaymentAdminRepository } from './payment.admin.repository';

const ids = (values: string[]) =>
  values.filter((value) => Types.ObjectId.isValid(value)).map((value) => new Types.ObjectId(value));

/** The "or" group of a search, as one Mongo clause. An empty group matches nothing, which is the right answer. */
function anyOf(group: NonNullable<AdminPaymentFilter['anyOf']>): QueryFilter<PaymentDoc> {
  return {
    $or: [
      { _id: { $in: ids(group.paymentIds) } },
      { userId: { $in: ids(group.userIds) } },
      { providerRef: { $in: group.refs } },
      { providerPaymentRef: { $in: group.refs } },
      { refundRef: { $in: group.refs } },
    ],
  };
}

class MongoPaymentAdminRepository implements PaymentAdminRepository {
  private readonly Payment;

  constructor(connection: Connection) {
    this.Payment = definePaymentModel(connection);
  }

  async list({ filter, cursor, limit }: Parameters<PaymentAdminRepository['list']>[0]) {
    const query: QueryFilter<PaymentDoc> = {};
    if (filter.status) query.status = filter.status;
    if (filter.anyOf) Object.assign(query, anyOf(filter.anyOf));
    if (cursor && Types.ObjectId.isValid(cursor)) query._id = { $lt: new Types.ObjectId(cursor) };
    const docs = await this.Payment.find(query)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .lean()
      .exec();
    const page = docs.slice(0, limit).map((doc) => toPaymentRecord(doc as unknown as PaymentRow));
    return { items: page, nextCursor: docs.length > limit ? (page.at(-1)?.id ?? null) : null };
  }

  countRefundsDue() {
    return this.Payment.countDocuments({ status: 'refund_pending' }).exec();
  }
}

export const createMongoPaymentAdminRepository = (connection: Connection): PaymentAdminRepository =>
  new MongoPaymentAdminRepository(connection);
