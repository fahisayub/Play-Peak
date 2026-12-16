import { slugify } from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import type { CategoryChange, CategoryRecord, CategoryRepository } from './category.repository';
import { toCategoryView, type CategoryView } from './category.service';

export interface AdminCategoryView extends CategoryView {
  productCount: number;
}

export interface CategoryAdminDeps {
  categories: CategoryRepository;
  /** How many products (archived too) each category holds, by category id. Supplied by the products module. */
  productCounts: () => Promise<Record<string, number>>;
}

export interface CategoryAdminService {
  list(): Promise<AdminCategoryView[]>;
  create(input: { name: string; description?: string }): Promise<AdminCategoryView>;
  update(id: string, input: { name: string; description?: string }): Promise<AdminCategoryView>;
  remove(id: string): Promise<{ outcome: 'deleted' }>;
}

const DUPLICATE = 'There is already a category with that name.';

function saved(change: CategoryChange, count: number): AdminCategoryView {
  if (change.outcome === 'duplicate')
    throw new AppError('DUPLICATE', DUPLICATE, { name: DUPLICATE });
  if (change.outcome === 'not_found')
    throw new AppError('NOT_FOUND', 'We could not find that category.');
  return { ...toCategoryView(change.category), productCount: count };
}

export function createCategoryAdminService(deps: CategoryAdminDeps): CategoryAdminService {
  const { categories, productCounts } = deps;
  const countFor = async (record: Pick<CategoryRecord, 'id'>) =>
    (await productCounts())[record.id] ?? 0;
  return {
    async list() {
      const [all, counts] = await Promise.all([categories.list(), productCounts()]);
      return all.map((record) => ({
        ...toCategoryView(record),
        productCount: counts[record.id] ?? 0,
      }));
    },

    async create({ name, description = '' }) {
      const slug = slugify(name);
      if (!slug)
        throw new AppError('VALIDATION_ERROR', 'Check the highlighted fields.', {
          name: 'Use letters or numbers in the name.',
        });
      return saved(await categories.create({ name, slug, description }), 0);
    },

    async update(id, { name, description = '' }) {
      const change = await categories.update(id, { name, description });
      return saved(change, change.outcome === 'saved' ? await countFor(change.category) : 0);
    },

    async remove(id) {
      const found = await categories.findById(id);
      if (!found) throw new AppError('NOT_FOUND', 'We could not find that category.');
      const used = await countFor(found);
      if (used > 0) {
        const games = used === 1 ? '1 game' : `${used} games`;
        throw new AppError(
          'CATEGORY_IN_USE',
          `Move its products first. This category still has ${games}.`,
        );
      }
      await categories.remove(id);
      return { outcome: 'deleted' };
    },
  };
}
