import { resolve } from 'node:path';
import { stageForBoxAge } from '@playpeak/shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testSettings } from '../../../test/test-settings';
import { createApp } from '../../app';
import { createBetterAuthIdentity } from '../../platform/auth/providers/better-auth/better-auth.identity';
import { connectDatabase, type MongoDatabase } from '../../platform/database';
import { createMemoryReporter } from '../../platform/error-reporting/providers/memory/memory.reporter';
import { createMemoryLogger } from '../../platform/logging/providers/memory/memory.logger';
import { createMemoryStorage } from '../../platform/storage/providers/memory/memory.storage';
import { runSeed } from '../../seed/run-seed';
import { loadSeedProducts, type SeedProduct } from '../../seed/seed-data';
import {
  categoryRoutes,
  createCategoryController,
  createCategoryService,
  createMongoCategoryRepository,
} from '../categories';
import {
  createMongoProductRepository,
  createProductController,
  createProductService,
  productRoutes,
} from './index';
import { defineProductModel } from './product.model';

const PRODUCTS_FILE = resolve(import.meta.dirname, '../../../../../seed/products.json');
const settings = testSettings();
let db: MongoDatabase;
let app: ReturnType<typeof createApp>;
let seed: SeedProduct[];

/** The expected answers are worked out here from the seed file with plain JavaScript, not with the code under test. */
const stage = (p: SeedProduct) => stageForBoxAge(p.boxAge).minAge;
const overlaps = (p: SeedProduct, min: number, max: number) =>
  p.minPlayers <= max && p.maxPlayers >= min;
const slugs = (body: { data: { slug: string }[] }) => body.data.map((item) => item.slug);
const sorted = (list: string[]) => [...list].sort();
const get = (path: string) => request(app).get(`/api/v1${path}`);

beforeAll(async () => {
  db = await connectDatabase(settings.MONGODB_URI);
  const storage = createMemoryStorage();
  const categories = createMongoCategoryRepository(db.connection);
  const productRepository = createMongoProductRepository(db.connection);
  const { provider } = createBetterAuthIdentity(db.connection, {
    secret: settings.BETTER_AUTH_SECRET,
    baseUrl: settings.BETTER_AUTH_URL,
    production: false,
  });
  await runSeed(
    {
      identity: provider,
      admin: { email: 'admin@example.com', password: 'a-long-test-password' },
      categories,
      products: productRepository,
      storage,
      readImage: async () => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]),
    },
    { production: false, force: false, demo: false, productsFile: PRODUCTS_FILE },
  );
  seed = await loadSeedProducts(PRODUCTS_FILE);
  const products = createProductService({
    products: productRepository,
    categories,
    imageUrl: (key) => storage.publicUrl(key),
  });
  app = createApp({
    settings,
    logger: createMemoryLogger(),
    reporter: createMemoryReporter(),
    database: db,
    mount: (api) => {
      api.use(categoryRoutes(createCategoryController(createCategoryService(categories))));
      api.use(productRoutes(createProductController(products)));
    },
  });
}, 60_000);
afterAll(async () => {
  await db.connection.dropDatabase();
  await db.close();
});

describe('GET /categories', () => {
  it('lists the four categories in the order they were created', async () => {
    const { status, body } = await get('/categories');
    expect(status).toBe(200);
    expect(body.data.map((c: { slug: string }) => c.slug)).toEqual([
      'board-games',
      'puzzles',
      'building-science',
      'art-pretend-play',
    ]);
    expect(Object.keys(body.data[0]).sort()).toEqual(['description', 'id', 'name', 'slug']);
  });
});

describe('GET /products: paging and the card shape', () => {
  it('returns 12 of 33 newest first, with page meta', async () => {
    const { body } = await get('/products');
    expect(body.data).toHaveLength(12);
    expect(body.meta).toEqual({ total: 33, page: 1, pageCount: 3 });
    expect(slugs(body)).toEqual(
      seed
        .slice(-12)
        .reverse()
        .map((p) => p.slug),
    );
  });

  it('gives the four newest for the home page', async () => {
    const { body } = await get('/products?pageSize=4');
    expect(slugs(body)).toEqual(
      seed
        .slice(-4)
        .reverse()
        .map((p) => p.slug),
    );
  });

  it('shows exactly the card fields, a picture address and no rating before any review', async () => {
    const { body } = await get('/products?pageSize=1');
    expect(Object.keys(body.data[0]).sort()).toEqual(
      [
        'currency',
        'hasSmallParts',
        'id',
        'imageUrl',
        'inStock',
        'maxPlayers',
        'minAge',
        'minPlayers',
        'name',
        'playTimeMax',
        'playTimeMin',
        'priceMinor',
        'ratingAverage',
        'ratingCount',
        'slug',
        'updatedAt',
      ].sort(),
    );
    expect(body.data[0].imageUrl).toMatch(/^https?:\/\/.+\/.+/);
    expect(body.data[0].ratingAverage).toBeNull();
  });

  it('serves the last page, and an empty list past the end', async () => {
    expect((await get('/products?page=3')).body.data).toHaveLength(9);
    const past = await get('/products?page=9');
    expect(past.status).toBe(200);
    expect(past.body.data).toEqual([]);
    expect(past.body.meta).toMatchObject({ total: 33, page: 9, pageCount: 3 });
  });

  it('refuses a page size above 48 and a bad age, naming the field', async () => {
    const big = await get('/products?pageSize=49');
    expect(big.status).toBe(400);
    expect(big.body.error.fields.pageSize).toBeTruthy();
    const age = await get('/products?age=6');
    expect(age.status).toBe(400);
    expect(age.body.error.fields.age).toBeTruthy();
  });
});

describe('GET /products: the age rule', () => {
  it.each([3, 5, 8, 12])('age %i shows this stage or younger, closest first', async (age) => {
    const { body } = await get(`/products?age=${age}&pageSize=48`);
    const expected = seed.filter((p) => stage(p) <= age);
    expect(sorted(slugs(body))).toEqual(sorted(expected.map((p) => p.slug)));
    const stages = body.data.map((item: { minAge: number }) => item.minAge);
    expect(stages).toEqual([...stages].sort((a: number, b: number) => b - a));
  });
});

describe('GET /products: the players rule', () => {
  const choices: [string, number, number][] = [
    ['playersMin=1&playersMax=1', 1, 1],
    ['playersMin=2&playersMax=2', 2, 2],
    ['playersMin=3&playersMax=4', 3, 4],
    ['playersMin=5', 5, 99],
  ];
  it.each(choices)('%s keeps ranges that overlap', async (query, min, max) => {
    const { body } = await get(`/products?${query}&pageSize=48`);
    const expected = seed.filter((p) => overlaps(p, min, max));
    expect(sorted(slugs(body))).toEqual(sorted(expected.map((p) => p.slug)));
  });
});

describe('GET /products: filters combine', () => {
  it('age 8 with 2 to 4 players shows only matching products, small parts flagged correctly', async () => {
    const { body } = await get('/products?age=8&playersMin=2&playersMax=4&pageSize=48');
    const expected = seed.filter((p) => stage(p) <= 8 && overlaps(p, 2, 4));
    expect(expected.length).toBeGreaterThan(3);
    expect(sorted(slugs(body))).toEqual(sorted(expected.map((p) => p.slug)));
    for (const item of body.data) {
      const source = seed.find((p) => p.slug === item.slug)!;
      expect(item.hasSmallParts).toBe(source.hasSmallParts);
      expect(item.priceMinor).toBe(source.priceMinor);
    }
  });

  it('adds category, price and search with AND', async () => {
    const category = 'board-games';
    const { body } = await get(
      `/products?category=${category}&priceMin=50000&priceMax=100000&q=a&age=12&pageSize=48`,
    );
    const expected = seed.filter(
      (p) =>
        p.category === category &&
        p.priceMinor >= 50000 &&
        p.priceMinor <= 100000 &&
        p.name.toLowerCase().includes('a') &&
        stage(p) <= 12,
    );
    expect(sorted(slugs(body))).toEqual(sorted(expected.map((p) => p.slug)));
    expect(body.meta.total).toBe(expected.length);
  });

  it('gives an empty list, not an error, for an unknown category', async () => {
    const { status, body } = await get('/products?category=nope');
    expect(status).toBe(200);
    expect(body).toEqual({ data: [], meta: { total: 0, page: 1, pageCount: 1 } });
  });
});

describe('GET /products: search', () => {
  it('matches part of a name in any letter case', async () => {
    const word = seed[0]!.name.split(' ').pop()!.slice(0, 4);
    const lower = await get(`/products?q=${word.toLowerCase()}&pageSize=48`);
    const upper = await get(`/products?q=${word.toUpperCase()}&pageSize=48`);
    const expected = seed.filter((p) => p.name.toLowerCase().includes(word.toLowerCase()));
    expect(sorted(slugs(lower.body))).toEqual(sorted(expected.map((p) => p.slug)));
    expect(sorted(slugs(upper.body))).toEqual(sorted(slugs(lower.body)));
  });

  it.each(['(', '[a-', '.*', 'c++', '\\'])('treats %s as plain text, not a pattern', async (q) => {
    const { status, body } = await get(`/products?q=${encodeURIComponent(q)}`);
    expect(status).toBe(200);
    expect(body.meta.total).toBe(seed.filter((p) => p.name.toLowerCase().includes(q)).length);
  });

  it('refuses a search longer than 80 characters', async () => {
    const { status, body } = await get(`/products?q=${'a'.repeat(81)}`);
    expect(status).toBe(400);
    expect(body.error.fields.q).toBeTruthy();
  });
});

describe('GET /products/:slug', () => {
  it('returns the full product with stock, small-parts flag, pictures and category', async () => {
    const source = seed.find((p) => p.hasSmallParts)!;
    const { status, body } = await get(`/products/${source.slug}`);
    expect(status).toBe(200);
    const product = body.data;
    expect(product).toMatchObject({
      slug: source.slug,
      name: source.name,
      brand: source.brand,
      sku: source.sku,
      boxAge: source.boxAge,
      minAge: stage(source),
      stock: source.stock,
      inStock: source.stock > 0,
      hasSmallParts: true,
      description: source.description,
    });
    expect(product.category.slug).toBe(source.category);
    expect(product.images).toHaveLength(source.images.length);
    expect(product.images[0]).toMatchObject({ alt: source.images[0]!.alt });
    expect(product.images[0].url).toMatch(/^https?:\/\//);
    expect(new Date(product.updatedAt).toString()).not.toBe('Invalid Date');
  });

  it('returns 404 for an unknown product', async () => {
    const { status, body } = await get('/products/no-such-game');
    expect(status).toBe(404);
    expect(body.error.code).toBe('NOT_FOUND');
  });

  it('hides an archived product from the list, the page and search, and brings it back when restored', async () => {
    const Product = defineProductModel(db.connection);
    const target = seed[5]!;
    await Product.updateOne({ slug: target.slug }, { archived: true });
    try {
      expect((await get(`/products/${target.slug}`)).status).toBe(404);
      const listed = await get('/products?pageSize=48');
      expect(listed.body.meta.total).toBe(32);
      expect(slugs(listed.body)).not.toContain(target.slug);
      const found = await get(`/products?q=${encodeURIComponent(target.name)}`);
      expect(found.body.data).toEqual([]);
    } finally {
      await Product.updateOne({ slug: target.slug }, { archived: false });
    }
    expect((await get(`/products/${target.slug}`)).status).toBe(200);
  });
});

describe('GET /products/closest (the empty result screen)', () => {
  it('offers younger-but-fewer-players games and older-children games, up to three each', async () => {
    const { status, body } = await get('/products/closest?age=3&playersMin=5');
    expect(status).toBe(200);
    const fewer = seed
      .filter((p) => stage(p) <= 3 && p.maxPlayers < 5)
      .sort((a, b) => b.maxPlayers - a.maxPlayers || a.name.localeCompare(b.name));
    const older = seed.filter((p) => stage(p) > 3 && p.maxPlayers >= 5);
    expect(body.data.fewerPlayers).toHaveLength(Math.min(3, fewer.length));
    expect(body.data.fewerPlayers[0].maxPlayers).toBe(fewer[0]!.maxPlayers);
    expect(body.data.olderChildren).toHaveLength(Math.min(3, older.length));
    const minAges = body.data.olderChildren.map((i: { minAge: number }) => i.minAge);
    expect(minAges).toEqual([...minAges].sort((a: number, b: number) => a - b));
    for (const item of body.data.olderChildren) expect(item.maxPlayers).toBeGreaterThanOrEqual(5);
  });

  it('has nothing to offer without an age, and keeps other filters applied', async () => {
    const none = await get('/products/closest?playersMin=5');
    expect(none.body.data).toEqual({ fewerPlayers: [], olderChildren: [] });
    const cheap = await get('/products/closest?age=3&playersMin=5&priceMax=1');
    expect(cheap.body.data).toEqual({ fewerPlayers: [], olderChildren: [] });
  });
});
