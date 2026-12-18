import { Types, type Connection } from 'mongoose';
import { defineCategoryModel, type CategoryDoc } from './category.model';
import type {
  CategoryChange,
  CategoryInput,
  CategoryRecord,
  CategoryRepository,
} from './category.repository';

type CategoryRow = CategoryDoc & { _id: Types.ObjectId };

const isDuplicate = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;

const toRecord = (doc: CategoryRow): CategoryRecord => ({
  id: String(doc._id),
  name: doc.name,
  slug: doc.slug,
  description: doc.description,
});

class MongoCategoryRepository implements CategoryRepository {
  private readonly Category;

  constructor(connection: Connection) {
    this.Category = defineCategoryModel(connection);
  }

  async ensure(input: CategoryInput): Promise<CategoryRecord> {
    const doc = await this.Category.findOneAndUpdate(
      { slug: input.slug },
      { $setOnInsert: input },
      { upsert: true, returnDocument: 'after', lean: true },
    ).exec();
    if (!doc) throw new Error('The category could not be saved.');
    return toRecord(doc as CategoryRow);
  }

  async list() {
    const docs = await this.Category.find().sort({ _id: 1 }).lean().exec();
    return docs.map((doc) => toRecord(doc as CategoryRow));
  }

  async findBySlug(slug: string) {
    const doc = await this.Category.findOne({ slug }).lean().exec();
    return doc ? toRecord(doc as CategoryRow) : null;
  }

  async create(input: CategoryInput): Promise<CategoryChange> {
    try {
      const doc = await this.Category.create(input);
      return { outcome: 'saved', category: toRecord(doc.toObject() as CategoryRow) };
    } catch (error) {
      if (isDuplicate(error)) return { outcome: 'duplicate' };
      throw error;
    }
  }

  async update(
    id: string,
    changes: { name: string; description: string },
  ): Promise<CategoryChange> {
    if (!Types.ObjectId.isValid(id)) return { outcome: 'not_found' };
    try {
      const doc = await this.Category.findByIdAndUpdate(
        id,
        { $set: changes },
        { returnDocument: 'after', runValidators: true, lean: true },
      ).exec();
      return doc
        ? { outcome: 'saved', category: toRecord(doc as CategoryRow) }
        : { outcome: 'not_found' };
    } catch (error) {
      if (isDuplicate(error)) return { outcome: 'duplicate' };
      throw error;
    }
  }

  async remove(id: string) {
    if (!Types.ObjectId.isValid(id)) return false;
    return (await this.Category.deleteOne({ _id: id }).exec()).deletedCount === 1;
  }

  async findById(id: string) {
    if (!Types.ObjectId.isValid(id)) return null;
    const doc = await this.Category.findById(id).lean().exec();
    return doc ? toRecord(doc as CategoryRow) : null;
  }
}

/** A class, so each method is its own function under the 50-line limit (docs/RULES.md §2). */
export const createMongoCategoryRepository = (connection: Connection): CategoryRepository =>
  new MongoCategoryRepository(connection);
