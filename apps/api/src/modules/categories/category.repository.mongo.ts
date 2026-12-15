import { Types, type Connection } from 'mongoose';
import { defineCategoryModel, type CategoryDoc } from './category.model';
import type { CategoryInput, CategoryRecord, CategoryRepository } from './category.repository';

type CategoryRow = CategoryDoc & { _id: Types.ObjectId };

const toRecord = (doc: CategoryRow): CategoryRecord => ({
  id: String(doc._id),
  name: doc.name,
  slug: doc.slug,
  description: doc.description,
});

export function createMongoCategoryRepository(connection: Connection): CategoryRepository {
  const Category = defineCategoryModel(connection);
  return {
    async ensure(input: CategoryInput): Promise<CategoryRecord> {
      const doc = await Category.findOneAndUpdate(
        { slug: input.slug },
        { $setOnInsert: input },
        { upsert: true, returnDocument: 'after', lean: true },
      ).exec();
      if (!doc) throw new Error('The category could not be saved.');
      return toRecord(doc as CategoryRow);
    },
    async list() {
      const docs = await Category.find().sort({ _id: 1 }).lean().exec();
      return docs.map((doc) => toRecord(doc as CategoryRow));
    },
    async findBySlug(slug) {
      const doc = await Category.findOne({ slug }).lean().exec();
      return doc ? toRecord(doc as CategoryRow) : null;
    },
    async findById(id) {
      if (!Types.ObjectId.isValid(id)) return null;
      const doc = await Category.findById(id).lean().exec();
      return doc ? toRecord(doc as CategoryRow) : null;
    },
  };
}
