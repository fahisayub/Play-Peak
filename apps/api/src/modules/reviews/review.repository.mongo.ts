import type { ReviewStatus } from '@playpeak/shared';
import { Types, type Connection } from 'mongoose';
import type { TransactionHandle } from '../../platform/database/database.port';
import { sessionOf } from '../../platform/database/mongo-database';
import { defineReviewModel, type ReviewDoc } from './review.model';
import type {
  Moderated,
  ReviewContent,
  ReviewRecord,
  ReviewRepository,
  SavedReview,
} from './review.repository';

type Row = ReviewDoc & { _id: Types.ObjectId; createdAt: Date };
const asRow = (doc: unknown): Row => doc as Row;
const oid = (id: string) => new Types.ObjectId(id);

function toRecord(doc: Row): ReviewRecord {
  return {
    id: String(doc._id),
    productId: String(doc.productId),
    userId: String(doc.userId),
    orderId: String(doc.orderId),
    rating: doc.rating,
    ...(doc.title ? { title: doc.title } : {}),
    ...(doc.body ? { body: doc.body } : {}),
    authorName: doc.authorName,
    status: doc.status,
    version: doc.version,
    createdAt: doc.createdAt,
  };
}

class MongoReviewRepository implements ReviewRepository {
  private readonly Review;

  constructor(connection: Connection) {
    this.Review = defineReviewModel(connection);
  }

  async findMine(userId: string, productId: string) {
    const doc = await this.Review.findOne({ userId: oid(userId), productId: oid(productId) })
      .lean()
      .exec();
    return doc ? toRecord(asRow(doc)) : null;
  }

  async saveMine(
    who: { userId: string; productId: string; orderId: string; authorName: string },
    content: ReviewContent,
    tx: TransactionHandle,
  ): Promise<SavedReview> {
    const key = { userId: oid(who.userId), productId: oid(who.productId) };
    const before = await this.Review.findOne(key, null, { session: sessionOf(tx) })
      .lean()
      .exec();
    // Text left out is removed, not kept from the earlier version: the form always sends the whole review.
    const set: Record<string, unknown> = {
      orderId: oid(who.orderId),
      authorName: who.authorName,
      rating: content.rating,
      status: 'pending' satisfies ReviewStatus,
      ...(content.title ? { title: content.title } : {}),
      ...(content.body ? { body: content.body } : {}),
    };
    const unset: Record<string, 1> = { moderatedBy: 1, moderatedAt: 1 };
    if (!content.title) unset.title = 1;
    if (!content.body) unset.body = 1;
    const doc = await this.Review.findOneAndUpdate(
      key,
      { $set: set, $unset: unset, $inc: { version: 1 } },
      { upsert: true, returnDocument: 'after', lean: true, session: sessionOf(tx) },
    ).exec();
    return { review: toRecord(asRow(doc)), before: before ? toRecord(asRow(before)) : null };
  }

  async deleteMine(userId: string, productId: string, tx: TransactionHandle) {
    const doc = await this.Review.findOneAndDelete(
      { userId: oid(userId), productId: oid(productId) },
      { session: sessionOf(tx), lean: true },
    ).exec();
    return doc ? toRecord(asRow(doc)) : null;
  }

  async deleteAllOf(userId: string, tx: TransactionHandle) {
    const filter = { userId: oid(userId) };
    const docs = await this.Review.find(filter, null, { session: sessionOf(tx) })
      .lean()
      .exec();
    await this.Review.deleteMany(filter, { session: sessionOf(tx) }).exec();
    return docs.map((doc) => toRecord(asRow(doc)));
  }

  async listPublished(productId: string, { page, pageSize }: { page: number; pageSize: number }) {
    const filter = { productId: oid(productId), status: 'published' as ReviewStatus };
    const [docs, total] = await Promise.all([
      this.Review.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean()
        .exec(),
      this.Review.countDocuments(filter).exec(),
    ]);
    return { items: docs.map((doc) => toRecord(asRow(doc))), total };
  }

  async listForSummary(productId: string, limit: number) {
    const docs = await this.Review.find({
      productId: oid(productId),
      status: 'published' satisfies ReviewStatus,
      $or: [{ title: { $exists: true, $ne: '' } }, { body: { $exists: true, $ne: '' } }],
    })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .lean()
      .exec();
    return docs.map((doc) => toRecord(asRow(doc)));
  }

  async stillPublished(ids: string[]) {
    const valid = ids.filter((id) => Types.ObjectId.isValid(id)).map(oid);
    const docs = await this.Review.find({ _id: { $in: valid }, status: 'published' })
      .select({ version: 1 })
      .lean()
      .exec();
    return new Map(docs.map((doc) => [String(doc._id), doc.version]));
  }

  async listForAdmin({
    status,
    cursor,
    limit,
  }: {
    status: ReviewStatus;
    cursor?: string;
    limit: number;
  }) {
    const oldestFirst = status === 'pending';
    const filter: Record<string, unknown> = { status };
    if (cursor && Types.ObjectId.isValid(cursor)) {
      filter._id = oldestFirst ? { $gt: oid(cursor) } : { $lt: oid(cursor) };
    }
    const docs = await this.Review.find(filter)
      .sort({ _id: oldestFirst ? 1 : -1 })
      .limit(limit + 1)
      .lean()
      .exec();
    const items = docs.slice(0, limit).map((doc) => toRecord(asRow(doc)));
    return { items, nextCursor: docs.length > limit ? (items.at(-1)?.id ?? null) : null };
  }

  async moderate(
    change: {
      id: string;
      version: number;
      status: 'published' | 'rejected';
      adminId: string;
      at: Date;
    },
    tx: TransactionHandle,
  ): Promise<Moderated> {
    if (!Types.ObjectId.isValid(change.id)) return { outcome: 'not_found' };
    const session = sessionOf(tx);
    const before = await this.Review.findById(change.id, null, { session }).lean().exec();
    if (!before) return { outcome: 'not_found' };
    const doc = await this.Review.findOneAndUpdate(
      { _id: change.id, version: change.version },
      {
        $set: { status: change.status, moderatedBy: oid(change.adminId), moderatedAt: change.at },
        $inc: { version: 1 },
      },
      { returnDocument: 'after', lean: true, session },
    ).exec();
    if (!doc) return { outcome: 'stale' };
    return { outcome: 'saved', review: toRecord(asRow(doc)), before: toRecord(asRow(before)) };
  }
}

export const createMongoReviewRepository = (connection: Connection): ReviewRepository =>
  new MongoReviewRepository(connection);
