import { stageForBoxAge, DEFAULT_CURRENCY } from '@playpeak/shared';
import { Types, type Connection } from 'mongoose';
import type { TransactionHandle } from '../../platform/database/database.port';
import { sessionOf } from '../../platform/database/mongo-database';
import { defineProductModel, type ProductDoc } from './product.model';
import {
  buildProductQuery,
  fewerPlayersQuery,
  olderChildrenQuery,
  productOrder,
} from './product.query';
import type {
  ProductFilter,
  ProductInput,
  ProductStockRecord,
  StockLine,
  ProductRecord,
  ProductRepository,
  ProductSummaryRecord,
} from './product.repository';

type Row = ProductDoc & { _id: Types.ObjectId; updatedAt: Date };

/** Lean reads are plain objects: Mongoose does not type the timestamps it adds, so say what is there. */
const asRow = (doc: unknown): Row => doc as Row;

/** The list needs no description, barcode or brand, so they are left out of the read. */
const SUMMARY_FIELDS =
  'slug name priceMinor currency images minAge minPlayers maxPlayers playTimeMin playTimeMax hasSmallParts stock ratingCount ratingSum updatedAt';

function toSummary(doc: Row): ProductSummaryRecord {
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
    ratingCount: doc.ratingCount,
    ratingSum: doc.ratingSum,
    updatedAt: doc.updatedAt,
  };
}

function toRecord(doc: Row): ProductRecord {
  return {
    ...toSummary(doc),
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
  };
}

/** What is stored for a new product: the derived fields (`minAge`, the lower-case name) are set here, never sent in. */
function toDocument(input: ProductInput) {
  const { categoryId, ...rest } = input;
  return {
    ...rest,
    categoryId: new Types.ObjectId(categoryId),
    nameSearch: input.name.toLowerCase(),
    minAge: stageForBoxAge(input.boxAge).minAge,
    currency: DEFAULT_CURRENCY,
  };
}

const STOCK_FIELDS =
  'slug name sku priceMinor currency images hasSmallParts stock archived categoryId minAge minPlayers maxPlayers';

function toStockRecord(doc: Row): ProductStockRecord {
  return {
    id: String(doc._id),
    slug: doc.slug,
    name: doc.name,
    sku: doc.sku,
    priceMinor: doc.priceMinor,
    currency: doc.currency,
    ...(doc.images[0] ? { imageKey: doc.images[0].key } : {}),
    hasSmallParts: doc.hasSmallParts,
    stock: doc.stock,
    archived: doc.archived,
    categoryId: String(doc.categoryId),
    minAge: doc.minAge,
    minPlayers: doc.minPlayers,
    maxPlayers: doc.maxPlayers,
  };
}

class MongoProductRepository implements ProductRepository {
  private readonly Product;

  constructor(connection: Connection) {
    this.Product = defineProductModel(connection);
  }

  private async closest(
    query: Record<string, unknown> | null,
    order: Record<string, 1 | -1>,
    limit: number,
  ): Promise<ProductSummaryRecord[]> {
    if (!query) return [];
    const docs = await this.Product.find(query, SUMMARY_FIELDS)
      .sort(order)
      .limit(limit)
      .lean()
      .exec();
    return docs.map((doc) => toSummary(asRow(doc)));
  }

  async addIfMissing(input: ProductInput): Promise<boolean> {
    const document = toDocument(input);
    // Check the same rules as an admin save before writing (DATA-MODEL.md: Mongoose mirrors Zod).
    await new this.Product(document).validate();
    const result = await this.Product.updateOne(
      { sku: input.sku },
      { $setOnInsert: document },
      { upsert: true },
    );
    return result.upsertedCount === 1;
  }

  async search(filter: ProductFilter, { page, pageSize }: { page: number; pageSize: number }) {
    const query = buildProductQuery(filter);
    const [docs, total] = await Promise.all([
      this.Product.find(query, SUMMARY_FIELDS)
        .sort(productOrder(filter))
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean()
        .exec(),
      this.Product.countDocuments(query).exec(),
    ]);
    return { items: docs.map((doc) => toSummary(asRow(doc))), total };
  }

  async findBySlug(slug: string) {
    const doc = await this.Product.findOne({ slug, archived: false }).lean().exec();
    return doc ? toRecord(asRow(doc)) : null;
  }

  async findClosest(filter: ProductFilter, limit: number) {
    const [fewerPlayers, olderChildren] = await Promise.all([
      this.closest(fewerPlayersQuery(filter), { maxPlayers: -1, name: 1, _id: 1 }, limit),
      this.closest(olderChildrenQuery(filter), { minAge: 1, name: 1, _id: 1 }, limit),
    ]);
    return { fewerPlayers, olderChildren };
  }

  async findStockByIds(ids: readonly string[]) {
    if (!ids.length) return [];
    const docs = await this.Product.find(
      { _id: { $in: ids.map((id) => new Types.ObjectId(id)) } },
      STOCK_FIELDS,
    )
      .lean()
      .exec();
    return docs.map((doc) => toStockRecord(asRow(doc)));
  }

  async takeStock(lines: readonly StockLine[], tx: TransactionHandle) {
    // Always in the same order, so two buyers of the same games meet on the first one, not crosswise.
    for (const line of [...lines].sort((a, b) => a.productId.localeCompare(b.productId))) {
      const result = await this.Product.updateOne(
        {
          _id: new Types.ObjectId(line.productId),
          archived: false,
          stock: { $gte: line.quantity },
        },
        { $inc: { stock: -line.quantity } },
        { session: sessionOf(tx) },
      );
      if (result.modifiedCount !== 1) return false;
    }
    return true;
  }

  async countsByCategory() {
    const rows = await this.Product.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
    ]).exec();
    return Object.fromEntries(rows.map((row) => [String(row._id), row.count]));
  }

  async adjustRating(
    productId: string,
    change: { count: number; sum: number },
    tx: TransactionHandle,
  ) {
    const result = await this.Product.updateOne(
      { _id: new Types.ObjectId(productId) },
      { $inc: { ratingCount: change.count, ratingSum: change.sum } },
      { session: sessionOf(tx) },
    );
    return result.matchedCount === 1;
  }

  async returnStock(lines: readonly StockLine[], tx: TransactionHandle) {
    for (const line of lines) {
      await this.Product.updateOne(
        { _id: new Types.ObjectId(line.productId) },
        { $inc: { stock: line.quantity } },
        { session: sessionOf(tx) },
      );
    }
  }
}

/** A class, so each method is its own function under the 50-line limit (RULES.md §2). */
export const createMongoProductRepository = (connection: Connection): ProductRepository =>
  new MongoProductRepository(connection);
