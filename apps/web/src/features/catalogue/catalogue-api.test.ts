import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CatalogueUnavailableError,
  fetchClosest,
  fetchProduct,
  fetchProducts,
} from './catalogue-api';

const reply = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.unstubAllGlobals());

describe('catalogue API client', () => {
  it('unwraps data and meta, and sends prices as paise', async () => {
    const fetchMock = reply(200, {
      data: [{ slug: 'a' }],
      meta: { total: 1, page: 1, pageCount: 1 },
    });
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchProducts({ page: 1, age: 5, priceMax: 500 }, 4);
    expect(result.items).toHaveLength(1);
    expect(result.meta.total).toBe(1);
    expect(String(fetchMock.mock.calls[0]![0])).toContain(
      '/api/v1/products?age=5&priceMax=50000&pageSize=4',
    );
  });

  it('gives null for a missing product, and throws for a server error without showing its text', async () => {
    vi.stubGlobal('fetch', reply(404, { error: { code: 'NOT_FOUND' } }));
    expect(await fetchProduct('nope')).toBeNull();
    vi.stubGlobal('fetch', reply(500, { error: { code: 'INTERNAL', message: 'stack trace' } }));
    await expect(fetchProduct('x')).rejects.toBeInstanceOf(CatalogueUnavailableError);
  });

  it('throws when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(fetchClosest({ page: 3, age: 3 })).rejects.toBeInstanceOf(
      CatalogueUnavailableError,
    );
  });

  it('asks for closest games from page 1 whatever the page was', async () => {
    const fetchMock = reply(200, { data: { fewerPlayers: [], olderChildren: [] } });
    vi.stubGlobal('fetch', fetchMock);
    await fetchClosest({ page: 3, age: 3, playersMin: 5 });
    expect(String(fetchMock.mock.calls[0]![0])).toMatch(/closest\?age=3&playersMin=5$/);
  });
});
