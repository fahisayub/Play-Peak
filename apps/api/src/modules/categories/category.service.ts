import type { CategoryRecord, CategoryRepository } from './category.repository';

/** The shape `GET /categories` returns (docs/API.md section 3). */
export interface CategoryView {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export const toCategoryView = ({ id, name, slug, description }: CategoryRecord): CategoryView => ({
  id,
  name,
  slug,
  description,
});

export interface CategoryService {
  list(): Promise<CategoryView[]>;
}

export function createCategoryService(categories: CategoryRepository): CategoryService {
  return { list: async () => (await categories.list()).map(toCategoryView) };
}
