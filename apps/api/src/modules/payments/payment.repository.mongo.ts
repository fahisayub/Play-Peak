import { Types, type Connection } from 'mongoose';
import { sessionOf } from '../../platform/database/mongo-database';
import { definePaymentModel, type PaymentDoc } from './payment.model';
import { toPaymentRecord, type PaymentRow } from './payment.mapping.repository.mongo';
import type {
  NewPayment,
  PaymentHistoryEntry,
  PaymentRepository,
  RefundDue,
  RefundReason,
  WebhookRecord,
} from './payment.repository';
import type { Charge } from '../../platform/payments/payment.port';
import type { TransactionHandle } from '../../platform/database/database.port';
import { defineWebhookEventModel } from './webhook-event.model';

const oid = (id: string) => new Types.ObjectId(id);
const toRecord = (doc: unknown) => toPaymentRecord(doc as PaymentRow);

type Status = PaymentDoc['status'];
type Entry = Omit<PaymentHistoryEntry, 'at'>;

/** Which status each kind of refund may start from. */
const OWED_FROM: Record<RefundReason, Status> = {
  stock: 'pending',
  cancelled: 'completed',
  late_payment: 'failed',
};

const chargeFields = (charge: Charge | undefined) =>
  charge ? { providerPaymentRef: charge.providerPaymentRef, method: charge.method } : {};

const historyLine = ({ by, ...rest }: Entry) => ({
  ...rest,
  at: new Date(),
  ...(by ? { by: oid(by) } : {}),
});

interface Change {
  from: Status;
  set: Partial<PaymentDoc>;
  entry: Entry;
}

class MongoPaymentRepository implements PaymentRepository {
  private readonly Payment;
  private readonly WebhookEvent;

  constructor(connection: Connection) {
    this.Payment = definePaymentModel(connection);
    this.WebhookEvent = defineWebhookEventModel(connection);
  }

  /** Changes a payment only while it is in `from`, so two calls cannot both win. */
  private async changeFrom(id: string, change: Change, tx?: TransactionHandle) {
    const doc = await this.Payment.findOneAndUpdate(
      { _id: oid(id), status: change.from },
      { $set: change.set, $push: { history: historyLine(change.entry) } },
      { returnDocument: 'after', lean: true, session: sessionOf(tx) },
    ).exec();
    return doc ? toRecord(doc) : null;
  }

  async create(payment: NewPayment, tx: TransactionHandle) {
    const { userId, items, giftWrap, ...rest } = payment;
    const [doc] = await this.Payment.create(
      [
        {
          ...rest,
          ...(giftWrap ? { giftWrap } : {}),
          userId: oid(userId),
          history: [historyLine({ event: 'started' })],
          items: items.map((line) => ({ ...line, productId: oid(line.productId) })),
        },
      ],
      { session: sessionOf(tx) },
    );
    if (!doc) throw new Error('The payment was not saved.');
    return toRecord(doc.toObject());
  }

  async findByKey(userId: string, idempotencyKey: string) {
    const doc = await this.Payment.findOne({ userId: oid(userId), idempotencyKey })
      .lean()
      .exec();
    return doc ? toRecord(doc) : null;
  }

  async findOwned(userId: string, id: string) {
    const doc = await this.Payment.findOne({ _id: oid(id), userId: oid(userId) })
      .lean()
      .exec();
    return doc ? toRecord(doc) : null;
  }

  async findById(id: string) {
    const doc = await this.Payment.findById(oid(id)).lean().exec();
    return doc ? toRecord(doc) : null;
  }

  async findByProviderRef(provider: string, providerRef: string) {
    const doc = await this.Payment.findOne({ provider, providerRef }).lean().exec();
    return doc ? toRecord(doc) : null;
  }

  async setProviderRef(id: string, providerRef: string) {
    await this.Payment.updateOne({ _id: oid(id) }, { $set: { providerRef } }).exec();
  }

  async findPending(userId: string) {
    const doc = await this.Payment.findOne({ userId: oid(userId), status: 'pending' })
      .lean()
      .exec();
    return doc ? toRecord(doc) : null;
  }

  async findByProviderPaymentRef(provider: string, ref: string) {
    const doc = await this.Payment.findOne({ provider, providerPaymentRef: ref }).lean().exec();
    return doc ? toRecord(doc) : null;
  }

  async setCharge(id: string, charge: Charge) {
    await this.Payment.updateOne({ _id: oid(id) }, { $set: chargeFields(charge) }).exec();
  }

  async markFailed(id: string, reason: string, tx?: TransactionHandle) {
    const change: Change = {
      from: 'pending',
      set: { status: 'failed', failureReason: reason },
      entry: { event: 'failed', note: reason },
    };
    return (await this.changeFrom(id, change, tx)) !== null;
  }

  claimCompleted(id: string, charge: Charge | undefined, tx: TransactionHandle) {
    const set = { status: 'completed' as const, ...chargeFields(charge) };
    return this.changeFrom(id, { from: 'pending', set, entry: { event: 'paid' } }, tx);
  }

  async markRefundDue(id: string, due: RefundDue, tx?: TransactionHandle) {
    const { reason, charge, by, note } = due;
    const change: Change = {
      from: OWED_FROM[reason],
      set: { status: 'refund_pending', refundReason: reason, ...chargeFields(charge) },
      entry: { event: 'refund_due', by, ...(note ? { note } : {}) },
    };
    return (await this.changeFrom(id, change, tx)) !== null;
  }

  async markRefunded(id: string, refundRef?: string) {
    const set = {
      status: 'refunded' as const,
      refundedAt: new Date(),
      ...(refundRef ? { refundRef } : {}),
    };
    return (
      (await this.changeFrom(id, { from: 'refund_pending', set, entry: { event: 'refunded' } })) !==
      null
    );
  }

  async addHistory(id: string, entry: Entry, tx?: TransactionHandle) {
    await this.Payment.updateOne(
      { _id: oid(id) },
      { $push: { history: historyLine(entry) } },
      { session: sessionOf(tx) },
    ).exec();
  }

  async claimCheck(id: string, now: Date, minGapMs: number) {
    const before = new Date(now.getTime() - minGapMs);
    const result = await this.Payment.updateOne(
      {
        _id: oid(id),
        status: 'pending',
        $or: [{ checkedAt: { $exists: false } }, { checkedAt: { $lte: before } }],
      },
      { $set: { checkedAt: now } },
    ).exec();
    return result.modifiedCount === 1;
  }

  async listPendingBefore(before: Date, limit: number) {
    const docs = await this.Payment.find({ status: 'pending', createdAt: { $lte: before } })
      .sort({ createdAt: 1 })
      .limit(limit)
      .lean()
      .exec();
    return docs.map((doc) => toRecord(doc));
  }

  async listRefundPending(limit: number) {
    const docs = await this.Payment.find({ status: 'refund_pending' })
      .sort({ updatedAt: 1 })
      .limit(limit)
      .lean()
      .exec();
    return docs.map((doc) => toRecord(doc));
  }

  async recordEvent({ provider, eventId, paymentId }: WebhookRecord, tx: TransactionHandle) {
    // Read first, never catch a duplicate-key error: inside a transaction that error aborts it. Two copies of
    // one event at once make MongoDB retry the loser, which then finds the first copy here.
    const session = sessionOf(tx);
    if (await this.WebhookEvent.exists({ provider, eventId }).session(session ?? null))
      return false;
    await this.WebhookEvent.create(
      [{ provider, eventId, paymentId: oid(paymentId), processedAt: new Date() }],
      { session },
    );
    return true;
  }
}

/** A class, so each method is its own function under the 50-line limit (docs/RULES.md §2). */
export const createMongoPaymentRepository = (connection: Connection): PaymentRepository =>
  new MongoPaymentRepository(connection);
