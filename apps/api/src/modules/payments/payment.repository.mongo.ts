import { Types, type Connection } from 'mongoose';
import { sessionOf } from '../../platform/database/mongo-database';
import { definePaymentModel, type PaymentDoc } from './payment.model';
import type {
  NewPayment,
  PaymentRecord,
  PaymentRepository,
  WebhookRecord,
} from './payment.repository';
import type { TransactionHandle } from '../../platform/database/database.port';
import { defineWebhookEventModel } from './webhook-event.model';

const DUPLICATE_KEY = 11000;
const isDuplicateKey = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  (error as { code?: number }).code === DUPLICATE_KEY;

type Row = PaymentDoc & { _id: Types.ObjectId };

/** Payments made before gift wrap, or without it, have no wrap. */
const toGiftWrap = (wrap: PaymentDoc['giftWrap']): PaymentRecord['giftWrap'] =>
  wrap
    ? {
        style: wrap.style,
        label: wrap.label,
        priceMinor: wrap.priceMinor,
        message: wrap.message ?? null,
      }
    : null;

function toRecord(doc: Row): PaymentRecord {
  return {
    id: String(doc._id),
    userId: String(doc.userId),
    provider: doc.provider,
    ...(doc.providerRef ? { providerRef: doc.providerRef } : {}),
    amountMinor: doc.amountMinor,
    subtotalMinor: doc.subtotalMinor ?? doc.amountMinor,
    discountMinor: doc.discountMinor ?? 0,
    deals: (doc.deals ?? []).map((deal) => ({ ...deal })),
    giftWrap: toGiftWrap(doc.giftWrap),
    currency: doc.currency,
    status: doc.status,
    items: doc.items.map((line) => ({
      productId: String(line.productId),
      sku: line.sku,
      name: line.name,
      priceMinor: line.priceMinor,
      quantity: line.quantity,
      discountMinor: line.discountMinor ?? 0,
    })),
    address: {
      name: doc.address.name,
      phone: doc.address.phone,
      line: doc.address.line,
      city: doc.address.city,
      state: doc.address.state,
      pin: doc.address.pin,
      country: doc.address.country,
    },
    idempotencyKey: doc.idempotencyKey,
    ...(doc.failureReason ? { failureReason: doc.failureReason } : {}),
  };
}

const oid = (id: string) => new Types.ObjectId(id);

interface Change {
  from: PaymentDoc['status'];
  set: Partial<PaymentDoc>;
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
      { $set: change.set },
      { returnDocument: 'after', lean: true, session: sessionOf(tx) },
    ).exec();
    return doc ? toRecord(doc as Row) : null;
  }

  async createOrFind(payment: NewPayment) {
    const { userId, items, giftWrap, ...rest } = payment;
    try {
      const doc = await this.Payment.create({
        ...rest,
        ...(giftWrap ? { giftWrap } : {}),
        userId: oid(userId),
        items: items.map((line) => ({ ...line, productId: oid(line.productId) })),
      });
      return { payment: toRecord(doc.toObject() as Row), created: true };
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      const existing = await this.findByKey(userId, payment.idempotencyKey);
      if (!existing) throw error;
      return { payment: existing, created: false };
    }
  }

  async findByKey(userId: string, idempotencyKey: string) {
    const doc = await this.Payment.findOne({ userId: oid(userId), idempotencyKey })
      .lean()
      .exec();
    return doc ? toRecord(doc as Row) : null;
  }

  async findOwned(userId: string, id: string) {
    const doc = await this.Payment.findOne({ _id: oid(id), userId: oid(userId) })
      .lean()
      .exec();
    return doc ? toRecord(doc as Row) : null;
  }

  async findById(id: string) {
    const doc = await this.Payment.findById(oid(id)).lean().exec();
    return doc ? toRecord(doc as Row) : null;
  }

  async findByProviderRef(provider: string, providerRef: string) {
    const doc = await this.Payment.findOne({ provider, providerRef }).lean().exec();
    return doc ? toRecord(doc as Row) : null;
  }

  async setProviderRef(id: string, providerRef: string) {
    await this.Payment.updateOne({ _id: oid(id) }, { $set: { providerRef } }).exec();
  }

  async markFailed(id: string, reason: string, tx?: TransactionHandle) {
    const change = { from: 'pending', set: { status: 'failed', failureReason: reason } } as const;
    return (await this.changeFrom(id, change, tx)) !== null;
  }

  claimCompleted(id: string, tx: TransactionHandle) {
    return this.changeFrom(id, { from: 'pending', set: { status: 'completed' } }, tx);
  }

  async markRefundPending(id: string) {
    return (
      (await this.changeFrom(id, { from: 'pending', set: { status: 'refund_pending' } })) !== null
    );
  }

  async markRefunded(id: string) {
    return (
      (await this.changeFrom(id, { from: 'refund_pending', set: { status: 'refunded' } })) !== null
    );
  }

  async listRefundPending(limit: number) {
    const docs = await this.Payment.find({ status: 'refund_pending' })
      .sort({ updatedAt: 1 })
      .limit(limit)
      .lean()
      .exec();
    return docs.map((doc) => toRecord(doc as Row));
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

/** A class, so each method is its own function under the 50-line limit (RULES.md §2). */
export const createMongoPaymentRepository = (connection: Connection): PaymentRepository =>
  new MongoPaymentRepository(connection);
