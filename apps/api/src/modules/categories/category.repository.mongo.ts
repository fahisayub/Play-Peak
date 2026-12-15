import type { Connection } from 'mongoose';
import type { CategoryInput, CategoryRecord, CategoryRepository } from './category.repository';
import { defineCategoryModel } from './category.model';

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
      return { id: String(doc._id), name: doc.name, slug: doc.slug, description: doc.description };
    },
  };
}
