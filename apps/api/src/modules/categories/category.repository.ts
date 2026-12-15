export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface CategoryInput {
  name: string;
  slug: string;
  description: string;
}

export interface CategoryRepository {
  /** Creates the category, or returns the one with this slug. Never changes an existing one. */
  ensure(input: CategoryInput): Promise<CategoryRecord>;
  /** Every category, in the order they were created. */
  list(): Promise<CategoryRecord[]>;
  findBySlug(slug: string): Promise<CategoryRecord | null>;
  /** A malformed id is simply not found. */
  findById(id: string): Promise<CategoryRecord | null>;
}
