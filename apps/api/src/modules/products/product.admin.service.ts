import { UPLOAD, type CreateProductBody, type UpdateProductBody } from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import type { ImageStorage } from '../../platform/storage/storage.port';
import type { CategoryRepository } from '../categories';
import { toAdminView, type AdminProductView } from './product.admin.presenter';
import type {
  AdminProductFilter,
  AdminProductRecord,
  AdminProductRepository,
  ProductChanges,
  ProductSaved,
} from './product.admin.repository';
import { checkNewPictures, deleteUnused } from './product.images';
import type { ImageUrl } from './product.presenter';

export interface ProductAdminDeps {
  products: AdminProductRepository;
  categories: CategoryRepository;
  storage: ImageStorage;
  imageUrl: ImageUrl;
  /** Which of these products were ever ordered. Supplied by the orders module. */
  orderedProductIds: (ids: readonly string[]) => Promise<string[]>;
  now: () => Date;
}

export interface UploadTicketView {
  uploadUrl: string;
  key: string;
  headers: Record<string, string>;
  expiresAt: string;
}

export interface ProductAdminService {
  /** `category` is the category's address (slug), as on the public list. */
  list(query: {
    q?: string;
    category?: string;
    archived?: boolean;
    page: number;
    pageSize: number;
  }): Promise<{ items: AdminProductView[]; total: number }>;
  get(id: string): Promise<AdminProductView>;
  create(adminId: string, body: CreateProductBody): Promise<AdminProductView>;
  update(adminId: string, id: string, body: UpdateProductBody): Promise<AdminProductView>;
  remove(adminId: string, id: string): Promise<{ outcome: 'deleted' | 'archived' }>;
  restore(adminId: string, id: string): Promise<AdminProductView>;
  uploadUrl(input: { contentType: string; size: number }): Promise<UploadTicketView>;
}

const missing = () => new AppError('NOT_FOUND', 'We could not find that product.');
const fieldError = (field: string, message: string) =>
  new AppError('VALIDATION_ERROR', 'Check the highlighted fields.', { [field]: message });

const staleVersion = () =>
  new AppError('STALE_VERSION', 'Someone else changed this game. Reload it and try again.');

/**
 * A stock the admin did not change is not written, so a sale since they opened the form is never undone (STK-1).
 * One they did change is written only if the stock is still what they read.
 */
function stockEdit({ version: _version, stockWas, stock, ...rest }: UpdateProductBody) {
  const changed = stock !== undefined && stock !== stockWas;
  return {
    changes: changed ? { ...rest, stock } : rest,
    expectedStock: changed ? stockWas : undefined,
  };
}

/** Turns every way a save can fail into the error the admin sees. */
function throwUnlessSaved(
  saved: ProductSaved,
): asserts saved is Extract<ProductSaved, { outcome: 'saved' }> {
  if (saved.outcome === 'saved') return;
  if (saved.outcome === 'not_found') throw missing();
  if (saved.outcome === 'stale') throw staleVersion();
  if (saved.outcome === 'stale_stock') throw staleStock(saved.stock);
  throw duplicate(saved.field);
}

const staleStock = (now: number) =>
  new AppError(
    'STALE_STOCK',
    `The stock is now ${now}: it changed while you were editing. Check it, then save again.`,
  );

const duplicate = (field: 'sku' | 'gtin') =>
  new AppError('DUPLICATE', duplicateMessage(field), { [field]: duplicateMessage(field) });

const duplicateMessage = (field: 'sku' | 'gtin') =>
  field === 'sku' ? 'Another game already has this SKU.' : 'Another game already has this barcode.';

/** The ranges must still make sense after a partial edit, which the schema alone cannot see. */
function checkMergedRanges(current: AdminProductRecord, changes: ProductChanges): void {
  const merged = { ...current, ...changes };
  if (merged.minPlayers > merged.maxPlayers)
    throw fieldError('maxPlayers', "The most can't be fewer than the fewest.");
  if (merged.playTimeMin > merged.playTimeMax)
    throw fieldError('playTimeMax', "The longest can't be shorter than the shortest.");
}

class ProductAdmin implements ProductAdminService {
  constructor(private readonly deps: ProductAdminDeps) {}

  private async requireCategory(id: string): Promise<void> {
    if (!(await this.deps.categories.findById(id)))
      throw fieldError('categoryId', 'Choose a category.');
  }

  private async views(records: AdminProductRecord[]): Promise<AdminProductView[]> {
    const { categories, orderedProductIds, imageUrl } = this.deps;
    const [all, ordered] = await Promise.all([
      categories.list(),
      orderedProductIds(records.map((record) => record.id)),
    ]);
    const names = new Map(all.map((category) => [category.id, category.name]));
    return records.map((record) =>
      toAdminView(
        record,
        {
          categoryName: names.get(record.categoryId) ?? 'Unknown',
          hasOrders: ordered.includes(record.id),
        },
        imageUrl,
      ),
    );
  }

  private async viewOf(record: AdminProductRecord): Promise<AdminProductView> {
    return (await this.views([record]))[0]!;
  }

  async list({ page, pageSize, category, ...rest }: Parameters<ProductAdminService['list']>[0]) {
    const filter: AdminProductFilter = rest;
    if (category) {
      const found = await this.deps.categories.findBySlug(category);
      // An unknown category matches nothing, as on the public list.
      if (!found) return { items: [], total: 0 };
      filter.categoryId = found.id;
    }
    const found = await this.deps.products.list(filter, { page, pageSize });
    return { items: await this.views(found.items), total: found.total };
  }

  async get(id: string) {
    const record = await this.deps.products.findById(id);
    if (!record) throw missing();
    return this.viewOf(record);
  }

  async create(adminId: string, body: CreateProductBody) {
    const { products, storage } = this.deps;
    const keys = body.images.map((image) => image.key);
    await this.requireCategory(body.categoryId);
    await checkNewPictures(storage, keys, []);
    const saved = await products.create(body, adminId);
    if (saved.outcome === 'duplicate') {
      await deleteUnused(storage, keys, []);
      throw duplicate(saved.field);
    }
    return this.viewOf(saved.product);
  }

  async update(adminId: string, id: string, body: UpdateProductBody) {
    const { products, storage } = this.deps;
    const current = await products.findById(id);
    if (!current) throw missing();
    const { changes, expectedStock } = stockEdit(body);
    checkMergedRanges(current, changes);
    if (changes.categoryId) await this.requireCategory(changes.categoryId);
    const held = current.images.map((image) => image.key);
    const sent = changes.images?.map((image) => image.key);
    if (sent) await checkNewPictures(storage, sent, held);
    const saved = await products.update({
      id,
      version: body.version,
      changes,
      expectedStock,
      adminId,
    });
    throwUnlessSaved(saved);
    if (sent) await deleteUnused(storage, held, sent);
    return this.viewOf(saved.product);
  }

  async remove(adminId: string, id: string) {
    const { products, storage, orderedProductIds } = this.deps;
    if (!(await products.findById(id))) throw missing();
    // A game that was ever ordered stays, because orders and reviews point at it; the rest is deleted (ADM-2).
    if ((await orderedProductIds([id])).includes(id)) {
      await products.setArchived(id, true, adminId);
      return { outcome: 'archived' as const };
    }
    const images = await products.remove(id);
    await deleteUnused(
      storage,
      (images ?? []).map((image) => image.key),
      [],
    );
    return { outcome: 'deleted' as const };
  }

  async restore(adminId: string, id: string) {
    const record = await this.deps.products.setArchived(id, false, adminId);
    if (!record) throw missing();
    return this.viewOf(record);
  }

  async uploadUrl(input: { contentType: string; size: number }) {
    const ticket = await this.deps.storage.createUploadUrl(input);
    return {
      uploadUrl: ticket.url,
      key: ticket.key,
      headers: ticket.headers,
      expiresAt: new Date(this.deps.now().getTime() + UPLOAD.urlValidSeconds * 1000).toISOString(),
    };
  }
}

/** A class, so each method is its own function under the 50-line limit (docs/RULES.md §2). */
export const createProductAdminService = (deps: ProductAdminDeps): ProductAdminService =>
  new ProductAdmin(deps);
