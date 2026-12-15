import type { CategoryRepository } from '../modules/categories';
import type { ProductImageInput, ProductRepository } from '../modules/products';
import type { ImageStorage } from '../platform/storage/storage.port';
import { SEED_CATEGORIES, type SeedProduct } from './seed-data';

const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export interface CatalogueDeps {
  categories: CategoryRepository;
  products: ProductRepository;
  storage: ImageStorage;
  /** Reads a picture by its path in `products.json`, for example `images/catan-1.jpg`. */
  readImage(path: string): Promise<Buffer>;
}

export interface CatalogueReport {
  categories: number;
  productsAdded: number;
  productsKept: number;
  imagesUploaded: number;
}

/** The same product always gets the same keys, so running the seed again never piles up copies. */
const keyFor = (slug: string, index: number, file: string): string =>
  `products/seed-${slug}-${index + 1}.${file.split('.').pop()}`;

async function uploadImages(deps: CatalogueDeps, product: SeedProduct) {
  let uploaded = 0;
  const images: ProductImageInput[] = [];
  for (const [index, image] of product.images.entries()) {
    const key = keyFor(product.slug, index, image.file);
    const body = await deps.readImage(image.file);
    const stored = await deps.storage.stat(key);
    if (stored?.size !== body.length) {
      await deps.storage.put(key, body, TYPES[image.file.split('.').pop() ?? ''] ?? 'image/jpeg');
      uploaded++;
    }
    images.push({ key, alt: image.alt, width: image.width, height: image.height });
  }
  return { images, uploaded };
}

/** Adds the categories and products that are missing. Existing ones are left exactly as they are. */
export async function seedCatalogue(
  deps: CatalogueDeps,
  products: SeedProduct[],
): Promise<CatalogueReport> {
  const ids = new Map<string, string>();
  for (const category of SEED_CATEGORIES)
    ids.set(category.slug, (await deps.categories.ensure(category)).id);

  const report: CatalogueReport = {
    categories: ids.size,
    productsAdded: 0,
    productsKept: 0,
    imagesUploaded: 0,
  };
  for (const product of products) {
    const { images, uploaded } = await uploadImages(deps, product);
    report.imagesUploaded += uploaded;
    const { category, images: _files, ...fields } = product;
    const added = await deps.products.addIfMissing({
      ...fields,
      categoryId: ids.get(category)!,
      images,
    });
    if (added) report.productsAdded++;
    else report.productsKept++;
  }
  return report;
}
