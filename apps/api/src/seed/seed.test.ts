import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testSettings } from '../../test/test-settings';
import { createMongoCategoryRepository } from '../modules/categories';
import { createMongoProductRepository } from '../modules/products';
import { createMongoReviewRepository } from '../modules/reviews';
import { defineProductModel } from '../modules/products/product.model';
import { createBetterAuthIdentity } from '../platform/auth/providers/better-auth/better-auth.identity';
import { connectDatabase, type MongoDatabase } from '../platform/database';
import { createMemoryStorage } from '../platform/storage/providers/memory/memory.storage';
import { runSeed, type SeedDeps, type SeedOptions } from './run-seed';
import { loadSeedProducts } from './seed-data';

const REAL_REVIEWS = resolve(import.meta.dirname, '../../../../seed/reviews.json');
const REAL_PRODUCTS = resolve(import.meta.dirname, '../../../../seed/products.json');
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const settings = testSettings();
let db: MongoDatabase;
let deps: SeedDeps;
let storage: ReturnType<typeof createMemoryStorage>;

const options = (overrides: Partial<SeedOptions> = {}): SeedOptions => ({
  production: false,
  force: false,
  demo: true,
  productsFile: REAL_PRODUCTS,
  ...overrides,
});

beforeAll(async () => {
  db = await connectDatabase(settings.MONGODB_URI);
  storage = createMemoryStorage();
  const { provider } = createBetterAuthIdentity(db.connection, {
    secret: settings.BETTER_AUTH_SECRET,
    baseUrl: settings.BETTER_AUTH_URL,
    production: false,
  });
  deps = {
    identity: provider,
    admin: { email: 'Admin@Example.com', password: 'a-long-test-password' },
    categories: createMongoCategoryRepository(db.connection),
    products: createMongoProductRepository(db.connection),
    storage,
    reviewDeps: { database: db, reviews: createMongoReviewRepository(db.connection) },
    // Pictures are not in Git, so tests read a tiny stand-in.
    readImage: async () => JPEG,
  };
});
afterAll(async () => {
  await db.connection.dropDatabase();
  await db.close();
});

describe('the real seed data', () => {
  it('has 33 products in 4 categories that pass the same rules as an admin save', async () => {
    const products = await loadSeedProducts(REAL_PRODUCTS);
    expect(products).toHaveLength(33);
    expect(new Set(products.map((p) => p.category)).size).toBe(4);
    expect(new Set(products.map((p) => p.sku)).size).toBe(33);
    expect(new Set(products.map((p) => p.slug)).size).toBe(33);
  });
});

describe('running the seed', () => {
  it('adds an admin, a demo shopper, 4 categories, 33 products and their pictures', async () => {
    const report = await runSeed(deps, options());
    expect(report.people.adminCreated).toBe(true);
    expect(report.people.demoShopper?.password.length).toBeGreaterThanOrEqual(12);
    expect(report.catalogue).toMatchObject({
      categories: 4,
      productsAdded: 33,
      productsKept: 0,
      imagesUploaded: 117,
    });
    expect(storage.files.size).toBe(117);
    const admin = (await deps.identity.listUsers({ q: 'admin@example.com', limit: 5 })).users[0];
    expect(admin?.role).toBe('admin');
  });

  it('files each product under the right stage and stores keys, never web addresses', async () => {
    const Product = defineProductModel(db.connection);
    const docs = await Product.find().lean();
    expect(docs).toHaveLength(33);
    for (const doc of docs) {
      expect([3, 5, 8, 12]).toContain(doc.minAge);
      expect(doc.minAge).toBeGreaterThanOrEqual(doc.boxAge);
      expect(
        doc.images.every((image) => /^products\/seed-[\w-]+\.(jpg|png|webp)$/.test(image.key)),
      ).toBe(true);
      expect([doc.ratingCount, doc.ratingSum, doc.version, doc.archived]).toEqual([0, 0, 0, false]);
    }
  });

  it('can be run again with no duplicates and no new uploads, and never undoes an admin edit', async () => {
    const Product = defineProductModel(db.connection);
    await Product.updateOne({ sku: 'BG-001' }, { $set: { stock: 3, priceMinor: 12300 } });
    const again = await runSeed(deps, options());
    expect(again.people).toEqual({ adminCreated: false });
    expect(again.catalogue).toMatchObject({
      productsAdded: 0,
      productsKept: 33,
      imagesUploaded: 0,
    });
    expect(await Product.countDocuments()).toBe(33);
    expect(await Product.findOne({ sku: 'BG-001' }).lean()).toMatchObject({
      stock: 3,
      priceMinor: 12300,
    });
    expect((await deps.identity.listUsers({ q: 'example.com', limit: 50 })).users).toHaveLength(2);
  });
});

describe('safety', () => {
  it('refuses production unless forced, and then makes no demo shopper', async () => {
    await expect(runSeed(deps, options({ production: true }))).rejects.toThrow(
      /production.*--force/,
    );
    const forced = await runSeed(deps, options({ production: true, force: true }));
    expect(forced.people.demoShopper).toBeUndefined();
  });

  it('stops on bad data before writing anything', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'seed-'));
    const file = join(dir, 'products.json');
    writeFileSync(file, JSON.stringify({ products: [{ sku: 'X', category: 'nope' }] }));
    await expect(loadSeedProducts(file)).rejects.toThrow(/not valid/);
    rmSync(dir, { recursive: true, force: true });
  });
});

describe('the demo reviews', () => {
  it('gives every product two or three published reviews with stars, and adds nothing the second time', async () => {
    const first = await runSeed(deps, options({ reviewsFile: REAL_REVIEWS }));
    expect(first.reviewsAdded).toBeGreaterThanOrEqual(66);
    const docs = await defineProductModel(db.connection).find().lean();
    for (const doc of docs) {
      expect(doc.ratingCount, doc.slug).toBeGreaterThanOrEqual(2);
      expect(doc.ratingCount, doc.slug).toBeLessThanOrEqual(3);
      const average = doc.ratingSum / doc.ratingCount;
      expect(average).toBeGreaterThanOrEqual(3);
      expect(average).toBeLessThanOrEqual(5);
    }
    const again = await runSeed(deps, options({ reviewsFile: REAL_REVIEWS }));
    expect(again.reviewsAdded).toBe(0);
    const unchanged = await defineProductModel(db.connection).find().lean();
    expect(unchanged.map((doc) => doc.ratingCount)).toEqual(docs.map((doc) => doc.ratingCount));
  });

  it('stops before writing anything when the file names a product that is not in the shop', async () => {
    const { writeFile, mkdtemp } = await import('node:fs/promises');
    const { tmpdir } = await import('node:os');
    const folder = await mkdtemp(`${tmpdir()}/reviews-`);
    const file = `${folder}/reviews.json`;
    await writeFile(
      file,
      JSON.stringify({
        reviews: [{ product: 'nope', author: 'Asha', rating: 5, title: '', body: '' }],
      }),
    );
    await expect(runSeed(deps, options({ reviewsFile: file }))).rejects.toThrow(/does not exist/);
  });
});
