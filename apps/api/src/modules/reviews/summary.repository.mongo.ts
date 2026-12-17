import { Types, type Connection } from 'mongoose';
import type { CheckedTag } from '@playpeak/shared';
import { defineSummaryModel, defineUsageModel, type SummaryDoc } from './summary.model';
import type { Claim, SummaryContent, SummaryRecord, SummaryRepository } from './summary.repository';

type Row = SummaryDoc & { _id: Types.ObjectId };
const oid = (id: string) => new Types.ObjectId(id);
const DUPLICATE_KEY = 11000;
const isDuplicate = (error: unknown) => (error as { code?: number }).code === DUPLICATE_KEY;

function contentOf(doc: Row): SummaryContent | null {
  if (!doc.text || !doc.generatedAt) return null;
  return {
    text: doc.text,
    tags: (doc.tags ?? []) as CheckedTag[],
    reviewCount: doc.reviewCount ?? 0,
    ratingCount: doc.ratingCount ?? 0,
    sources: doc.sources ?? [],
    model: doc.model ?? '',
    generatedAt: doc.generatedAt,
  };
}

const toRecord = (doc: Row): SummaryRecord => ({
  productId: String(doc.productId),
  content: contentOf(doc),
  hidden: doc.hidden,
  lastAttemptAt: doc.lastAttemptAt ?? null,
  lastFailure: doc.lastFailure ?? null,
});

const CONTENT_FIELDS = {
  text: 1,
  tags: 1,
  reviewCount: 1,
  ratingCount: 1,
  sources: 1,
  model: 1,
  generatedAt: 1,
};

class MongoSummaryRepository implements SummaryRepository {
  private readonly Summary;
  private readonly Usage;

  constructor(connection: Connection) {
    this.Summary = defineSummaryModel(connection);
    this.Usage = defineUsageModel(connection);
  }

  async find(productId: string) {
    const doc = await this.Summary.findOne({ productId: oid(productId) })
      .lean()
      .exec();
    return doc ? toRecord(doc as Row) : null;
  }

  async listForAdmin() {
    const docs = await this.Summary.find({ $or: [{ text: { $exists: true } }, { hidden: true }] })
      .sort({ _id: 1 })
      .limit(500)
      .lean()
      .exec();
    return docs.map((doc) => toRecord(doc as Row));
  }

  async claimAttempt(productId: string, at: Date, minGapMs: number): Promise<Claim> {
    const key = oid(productId);
    const free = [
      { lastAttemptAt: { $exists: false } },
      { lastAttemptAt: { $lte: new Date(at.getTime() - minGapMs) } },
    ];
    try {
      const doc = await this.Summary.findOneAndUpdate(
        { productId: key, $or: free },
        { $set: { lastAttemptAt: at }, $setOnInsert: { hidden: false } },
        { upsert: true, returnDocument: 'after', lean: true },
      ).exec();
      if (doc) return { claimed: true };
    } catch (error) {
      // The record exists and its last attempt is too recent: the upsert tried to make a second one.
      if (!isDuplicate(error)) throw error;
    }
    const recent = await this.find(productId);
    const last = recent?.lastAttemptAt?.getTime() ?? at.getTime();
    return { claimed: false, retryAfterMs: Math.max(0, last + minGapMs - at.getTime()) };
  }

  async saveContent(productId: string, content: SummaryContent, at: Date) {
    const result = await this.Summary.updateOne(
      { productId: oid(productId), lastAttemptAt: at },
      { $set: content, $unset: { lastFailure: 1 } },
    ).exec();
    return result.matchedCount > 0;
  }

  async clearContent(productId: string, at: Date) {
    await this.Summary.updateOne(
      { productId: oid(productId), lastAttemptAt: at },
      { $unset: { ...CONTENT_FIELDS, lastFailure: 1 } },
    ).exec();
  }

  async recordFailure(productId: string, code: string) {
    await this.Summary.updateOne(
      { productId: oid(productId) },
      { $set: { lastFailure: code } },
    ).exec();
  }

  async setHidden(productId: string, hidden: boolean, who: { adminId: string; at: Date }) {
    await this.Summary.updateOne(
      { productId: oid(productId) },
      hidden
        ? { $set: { hidden, hiddenBy: oid(who.adminId), hiddenAt: who.at } }
        : { $set: { hidden }, $unset: { hiddenBy: 1, hiddenAt: 1 } },
      { upsert: true },
    ).exec();
  }

  async takeDailyCall(day: string, limit: number) {
    if (limit <= 0) return false;
    try {
      const result = await this.Usage.updateOne(
        { day, calls: { $lt: limit } },
        { $inc: { calls: 1 } },
        { upsert: true },
      ).exec();
      return result.matchedCount + result.upsertedCount > 0;
    } catch (error) {
      if (isDuplicate(error)) return false;
      throw error;
    }
  }
}

export const createMongoSummaryRepository = (connection: Connection): SummaryRepository =>
  new MongoSummaryRepository(connection);
