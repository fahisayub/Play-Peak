import { afterEach, describe, expect, it, vi } from 'vitest';

const item = (slug: string) => ({ slug, updatedAt: '2026-12-15T10:00:00.000Z' });
const fetchProducts = vi.fn(async (filters: { page: number }) => ({
  items: filters.page === 1 ? [item('a'), item('b')] : [item('c')],
  meta: { total: 3, page: filters.page, pageCount: 2 },
}));
vi.mock('@/features/catalogue/catalogue-api', () => ({
  fetchProducts: (filters: { page: number }) => fetchProducts(filters),
  fetchCategories: async () => [{ slug: 'puzzles' }],
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  fetchProducts.mockClear();
});

async function load(indexable: boolean) {
  vi.stubEnv('SITE_INDEXABLE', String(indexable));
  vi.stubEnv('SITE_URL', 'https://shop.example');
  vi.resetModules();
  return (await import('./sitemap')).default();
}

describe('sitemap', () => {
  it('is empty, and reads nothing, while the demo is not meant to be found', async () => {
    expect(await load(false)).toEqual([]);
    expect(fetchProducts).not.toHaveBeenCalled();
  });

  it('lists the pages, categories and every product from every page, with last-modified dates and no filtered address', async () => {
    const entries = await load(true);
    const urls = entries.map((entry) => entry.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        'https://shop.example/',
        'https://shop.example/products',
        'https://shop.example/about',
        'https://shop.example/privacy',
        'https://shop.example/terms',
        'https://shop.example/shipping-returns',
        'https://shop.example/contact',
        'https://shop.example/category/puzzles',
        'https://shop.example/products/a',
        'https://shop.example/products/b',
        'https://shop.example/products/c',
      ]),
    );
    expect(urls.some((url) => url.includes('?'))).toBe(false);
    expect(entries.find((entry) => entry.url.endsWith('/products/a'))!.lastModified).toBe(
      '2026-12-15T10:00:00.000Z',
    );
  });
});
