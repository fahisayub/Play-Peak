import type { MetadataRoute } from 'next';
import { fetchCategories, fetchProducts } from '@/features/catalogue/catalogue-api';
import type { ProductCardData } from '@/features/catalogue/catalogue-types';
import { SITE_INDEXABLE, absoluteUrl } from '@/lib/seo/site';

/** Read from the shop's data each time it is asked for, never frozen at build time. */
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 48;
const STATIC_PAGES = [
  '/',
  '/products',
  '/about',
  '/privacy',
  '/terms',
  '/shipping-returns',
  '/contact',
];

/** Reads the list page by page until the last one (docs/API.md section 3). */
async function allProducts(): Promise<ProductCardData[]> {
  const first = await fetchProducts({ page: 1 }, PAGE_SIZE);
  const rest = await Promise.all(
    Array.from({ length: first.meta.pageCount - 1 }, (_, index) =>
      fetchProducts({ page: index + 2 }, PAGE_SIZE),
    ),
  );
  return [first, ...rest].flatMap((page) => page.items);
}

/**
 * Home, the list, categories, products that are not archived (with their last change), About and the
 * information pages. Empty while the demo is not meant to be found (docs/SEO.md section 1). No filtered or private addresses.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!SITE_INDEXABLE) return [];
  const [categories, products] = await Promise.all([fetchCategories(), allProducts()]);
  return [
    ...STATIC_PAGES.map((path) => ({ url: absoluteUrl(path) })),
    ...categories.map((category) => ({ url: absoluteUrl(`/category/${category.slug}`) })),
    ...products.map((product) => ({
      url: absoluteUrl(`/products/${product.slug}`),
      lastModified: product.updatedAt,
    })),
  ];
}
