import { stageForBoxAge, DEFAULT_CURRENCY } from '@playpeak/shared';
import { Types, type Connection } from 'mongoose';
import { defineProductModel, type ProductDoc } from './product.model';
import {
  buildProductQuery,
  fewerPlayersQuery,
  olderChildrenQuery,
  productOrder,
} from './product.query';
import type {
  ProductInput,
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

export function createMongoProductRepository(connection: Connection): ProductRepository {
  const Product = defineProductModel(connection);

  async function closest(
    query: Record<string, unknown> | null,
    order: Record<string, 1 | -1>,
    limit: number,
  ): Promise<ProductSummaryRecord[]> {
    if (!query) return [];
    const docs = await Product.find(query, SUMMARY_FIELDS).sort(order).limit(limit).lean().exec();
    return docs.map((doc) => toSummary(asRow(doc)));
  }

  return {
    async addIfMissing(input: ProductInput): Promise<boolean> {
      const document = toDocument(input);
      // Check the same rules as an admin save before writing (DATA-MODEL.md: Mongoose mirrors Zod).
      await new Product(document).validate();
      const result = await Product.updateOne(
        { sku: input.sku },
        { $setOnInsert: document },
        { upsert: true },
      );
      return result.upsertedCount === 1;
    },

    async search(filter, { page, pageSize }) {
      const query = buildProductQuery(filter);
      const [docs, total] = await Promise.all([
        Product.find(query, SUMMARY_FIELDS)
          .sort(productOrder(filter))
          .skip((page - 1) * pageSize)
          .limit(pageSize)
          .lean()
          .exec(),
        Product.countDocuments(query).exec(),
      ]);
      return { items: docs.map((doc) => toSummary(asRow(doc))), total };
    },

    async findBySlug(slug) {
      const doc = await Product.findOne({ slug, archived: false }).lean().exec();
      return doc ? toRecord(asRow(doc)) : null;
    },

    async findClosest(filter, limit) {
      const [fewerPlayers, olderChildren] = await Promise.all([
        closest(fewerPlayersQuery(filter), { maxPlayers: -1, name: 1, _id: 1 }, limit),
        closest(olderChildrenQuery(filter), { minAge: 1, name: 1, _id: 1 }, limit),
      ]);
      return { fewerPlayers, olderChildren };
    },
  };
}
