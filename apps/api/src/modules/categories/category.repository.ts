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

export type CategoryChange =
  | { outcome: 'saved'; category: CategoryRecord }
  | { outcome: 'duplicate' }
  | { outcome: 'not_found' };

export interface CategoryRepository {
  /** Creates the category, or returns the one with this slug. Never changes an existing one. */
  ensure(input: CategoryInput): Promise<CategoryRecord>;
  /** Every category, in the order they were created. */
  list(): Promise<CategoryRecord[]>;
  findBySlug(slug: string): Promise<CategoryRecord | null>;
  /** A malformed id is simply not found. */
  findById(id: string): Promise<CategoryRecord | null>;
  /** `duplicate` when the name or the address is already used (names compare without regard to case). */
  create(input: CategoryInput): Promise<CategoryChange>;
  /** Only the name and description change; the address never does (docs/DATA-MODEL.md). */
  update(id: string, changes: { name: string; description: string }): Promise<CategoryChange>;
  /** Removes it. The caller has already checked that no product uses it. Returns whether it existed. */
  remove(id: string): Promise<boolean>;
}
