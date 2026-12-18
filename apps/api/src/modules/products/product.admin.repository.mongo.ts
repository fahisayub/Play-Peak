import { DEFAULT_CURRENCY, slugify, stageForBoxAge } from '@playpeak/shared';
import { Types, type Connection } from 'mongoose';
import { escapeRegex } from '../../platform/database/escape-regex';
import { defineProductModel, type ProductDoc } from './product.model';
import type {
  AdminProductFilter,
  AdminProductRecord,
  AdminProductRepository,
  ProductChanges,
  ProductCreated,
  ProductEdit,
  ProductSaved,
} from './product.admin.repository';
import type { ProductInput } from './product.repository';
import { heldUnits } from './product.stock.repository.mongo';

type Row = ProductDoc & { _id: Types.ObjectId; updatedAt: Date };
const asRow = (doc: unknown): Row => doc as Row;

const SLUG_TRIES = 50;

function toRecord(doc: Row): AdminProductRecord {
  return {
    id: String(doc._id),
    slug: doc.slug,
    name: doc.name,
    priceMinor: doc.priceMinor,
    currency: doc.currency,
    ...(doc.images[0] ? { imageKey: doc.images[0].key } : {}),
    minAge: doc.minAge,
    minPlayers: doc.minPlayers,
    maxPlayers: doc.maxPlayers,
    playTimeMin: doc.playTimeMin,
    playTimeMax: doc.playTimeMax,
    hasSmallParts: doc.hasSmallParts,
    stock: doc.stock,
    heldUnits: heldUnits(doc.holds, new Date()),
    ratingCount: doc.ratingCount,
    ratingSum: doc.ratingSum,
    updatedAt: doc.updatedAt,
    description: doc.description,
    brand: doc.brand,
    sku: doc.sku,
    ...(doc.gtin ? { gtin: doc.gtin } : {}),
    countryOfOrigin: doc.countryOfOrigin,
    boxAge: doc.boxAge,
    categoryId: String(doc.categoryId),
    images: doc.images.map(({ key, alt, width, height }) => ({
      key,
      alt,
      ...(width ? { width } : {}),
      ...(height ? { height } : {}),
    })),
    archived: doc.archived,
    version: doc.version,
  };
}

/** Which unique index a duplicate-key error is about, or `null` if it is not one. */
function duplicateOf(error: unknown): string | null {
  const e = error as { code?: number; keyPattern?: Record<string, number> };
  if (e?.code !== 11000) return null;
  return Object.keys(e.keyPattern ?? {})[0] ?? 'unknown';
}

const derived = (changes: ProductChanges) => ({
  ...changes,
  ...(changes.categoryId ? { categoryId: new Types.ObjectId(changes.categoryId) } : {}),
  ...(changes.name === undefined ? {} : { nameSearch: changes.name.toLowerCase() }),
  ...(changes.boxAge === undefined ? {} : { minAge: stageForBoxAge(changes.boxAge).minAge }),
});

function toFilterQuery(filter: AdminProductFilter) {
  const query: Record<string, unknown> = {};
  if (filter.q) {
    const pattern = new RegExp(escapeRegex(filter.q), 'i');
    query.$or = [{ nameSearch: new RegExp(escapeRegex(filter.q.toLowerCase())) }, { sku: pattern }];
  }
  if (filter.categoryId) query.categoryId = new Types.ObjectId(filter.categoryId);
  if (filter.archived !== undefined) query.archived = filter.archived;
  return query;
}

class MongoAdminProductRepository implements AdminProductRepository {
  private readonly Product;

  constructor(connection: Connection) {
    this.Product = defineProductModel(connection);
  }

  async list(filter: AdminProductFilter, { page, pageSize }: { page: number; pageSize: number }) {
    const query = toFilterQuery(filter);
    const [docs, total] = await Promise.all([
      this.Product.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean()
        .exec(),
      this.Product.countDocuments(query).exec(),
    ]);
    return { items: docs.map((doc) => toRecord(asRow(doc))), total };
  }

  async findById(id: string) {
    if (!Types.ObjectId.isValid(id)) return null;
    const doc = await this.Product.findById(id).lean().exec();
    return doc ? toRecord(asRow(doc)) : null;
  }

  async create(input: Omit<ProductInput, 'slug'>, adminId: string): Promise<ProductCreated> {
    const base = slugify(input.name) || 'game';
    for (let attempt = 1; attempt <= SLUG_TRIES; attempt++) {
      const slug = attempt === 1 ? base : `${base}-${attempt}`;
      try {
        const doc = await this.Product.create({
          ...input,
          ...derived(input),
          slug,
          currency: DEFAULT_CURRENCY,
          updatedBy: new Types.ObjectId(adminId),
        });
        return { outcome: 'saved', product: toRecord(asRow(doc.toObject())) };
      } catch (error) {
        const field = duplicateOf(error);
        if (field === 'slug') continue;
        if (field === 'sku' || field === 'gtin') return { outcome: 'duplicate', field };
        throw error;
      }
    }
    throw new Error('No free address for this product name.');
  }

  async update({
    id,
    version,
    changes,
    expectedStock,
    adminId,
  }: ProductEdit): Promise<ProductSaved> {
    if (!Types.ObjectId.isValid(id)) return { outcome: 'not_found' };
    try {
      const doc = await this.Product.findOneAndUpdate(
        { _id: id, version, ...(expectedStock === undefined ? {} : { stock: expectedStock }) },
        {
          $set: { ...derived(changes), updatedBy: new Types.ObjectId(adminId) },
          $inc: { version: 1 },
        },
        { returnDocument: 'after', runValidators: true, lean: true },
      ).exec();
      if (doc) return { outcome: 'saved', product: toRecord(asRow(doc)) };
      return await this.whyNotSaved(id, version);
    } catch (error) {
      const field = duplicateOf(error);
      if (field === 'sku' || field === 'gtin') return { outcome: 'duplicate', field };
      throw error;
    }
  }

  /** The save matched nothing: the game is gone, its version moved, or its stock moved. */
  private async whyNotSaved(id: string, version: number): Promise<ProductSaved> {
    const now = await this.Product.findById(id).select('version stock').lean().exec();
    if (!now) return { outcome: 'not_found' };
    return now.version === version
      ? { outcome: 'stale_stock', stock: now.stock }
      : { outcome: 'stale' };
  }

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) return null;
    const doc = await this.Product.findByIdAndDelete(id).lean().exec();
    return doc ? toRecord(asRow(doc)).images : null;
  }

  async setArchived(id: string, archived: boolean, adminId: string) {
    if (!Types.ObjectId.isValid(id)) return null;
    const doc = await this.Product.findByIdAndUpdate(
      id,
      { $set: { archived, updatedBy: new Types.ObjectId(adminId) }, $inc: { version: 1 } },
      { returnDocument: 'after', lean: true },
    ).exec();
    return doc ? toRecord(asRow(doc)) : null;
  }
}

export const createMongoAdminProductRepository = (connection: Connection): AdminProductRepository =>
  new MongoAdminProductRepository(connection);
