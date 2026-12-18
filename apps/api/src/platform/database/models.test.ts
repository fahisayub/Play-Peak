import { Types } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { testSettings } from '../../../test/test-settings';
import { defineAddressModel } from '../../modules/addresses/address.model';
import { defineCartModel } from '../../modules/carts/cart.model';
import { defineCategoryModel } from '../../modules/categories/category.model';
import { defineOrderModel } from '../../modules/orders/order.model';
import { definePaymentModel } from '../../modules/payments/payment.model';
import { defineWebhookEventModel } from '../../modules/payments/webhook-event.model';
import { defineProductModel } from '../../modules/products/product.model';
import { defineReviewModel } from '../../modules/reviews/review.model';
import { runMigrations } from '../migrations/migration-runner';
import { connectDatabase, type MongoDatabase } from './index';
import { formatOrderNumber, nextOrderNumber } from './order-number';

const settings = testSettings();
let db: MongoDatabase;
const id = () => new Types.ObjectId();

beforeAll(async () => {
  db = await connectDatabase(settings.MONGODB_URI);
});
afterAll(async () => {
  await db.connection.dropDatabase();
  await db.close();
});

const product = () => ({
  name: 'River Race',
  nameSearch: 'river race',
  slug: 'river-race',
  description: 'Race.',
  brand: 'Maker',
  sku: 'BG-1',
  categoryId: id(),
  boxAge: 6,
  minAge: 8,
  minPlayers: 2,
  maxPlayers: 4,
  playTimeMin: 20,
  playTimeMax: 30,
  priceMinor: 69900,
  stock: 3,
  images: [{ key: 'a.jpg', alt: 'A' }],
  hasSmallParts: false,
});

describe('product validation mirrors the shared rules', () => {
  const Product = () => defineProductModel(db.connection);
  const invalid = async (change: object) =>
    new (Product())({ ...product(), ...change }).validate().then(
      () => null,
      (error: { errors: Record<string, unknown> }) => Object.keys(error.errors),
    );

  it('accepts a good product', async () => {
    expect(await invalid({})).toBeNull();
  });

  it('refuses a price of 0, negative stock and a fractional price', async () => {
    expect(await invalid({ priceMinor: 0 })).toContain('priceMinor');
    expect(await invalid({ stock: -1 })).toContain('stock');
    expect(await invalid({ priceMinor: 10.5 })).toContain('priceMinor');
  });

  it('refuses a box age outside 1 to 12 and a min age that is not a stage', async () => {
    expect(await invalid({ boxAge: 0 })).toContain('boxAge');
    expect(await invalid({ boxAge: 13 })).toContain('boxAge');
    expect(await invalid({ minAge: 6 })).toContain('minAge');
  });

  it('keeps 1 to 6 pictures and ranges the right way round', async () => {
    expect(await invalid({ images: [] })).toContain('images');
    const seven = Array.from({ length: 7 }, (_, i) => ({ key: `k${i}`, alt: 'a' }));
    expect(await invalid({ images: seven })).toContain('images');
    expect(await invalid({ minPlayers: 5, maxPlayers: 2 })).toContain('maxPlayers');
    expect(await invalid({ playTimeMin: 40, playTimeMax: 10 })).toContain('playTimeMax');
  });

  it('refuses a barcode with a wrong check digit', async () => {
    expect(await invalid({ gtin: '4006381333932' })).toContain('gtin');
    expect(await invalid({ gtin: '4006381333931' })).toBeNull();
  });
});

describe('other models', () => {
  it('refuses a 5-digit PIN, a phone without +91 and a state that is not on the list', async () => {
    const Address = defineAddressModel(db.connection);
    const base = {
      userId: id(),
      name: 'S',
      phone: '+919876543210',
      line: 'L',
      city: 'C',
      state: 'Kerala',
      pin: '682024',
    };
    expect(
      await new Address(base).validate().then(
        () => null,
        (e) => Object.keys(e.errors),
      ),
    ).toBeNull();
    for (const bad of [{ pin: '12345' }, { phone: '9876543210' }, { state: 'Atlantis' }]) {
      const keys = await new Address({ ...base, ...bad }).validate().then(
        () => [],
        (e) => Object.keys(e.errors),
      );
      expect(keys).toContain(Object.keys(bad)[0]);
    }
  });

  it('refuses a cart with a repeated product, more than 10 of one, or more than 50 lines', async () => {
    const Cart = defineCartModel(db.connection);
    const line = (productId = id(), quantity = 1) => ({ productId, quantity, priceSeenMinor: 100 });
    const p = id();
    expect(
      await new Cart({ userId: id(), items: [line(p), line(p)] }).validate().then(
        () => 'ok',
        () => 'bad',
      ),
    ).toBe('bad');
    expect(
      await new Cart({ userId: id(), items: [line(id(), 11)] }).validate().then(
        () => 'ok',
        () => 'bad',
      ),
    ).toBe('bad');
    const many = Array.from({ length: 51 }, () => line());
    expect(
      await new Cart({ userId: id(), items: many }).validate().then(
        () => 'ok',
        () => 'bad',
      ),
    ).toBe('bad');
    expect(
      await new Cart({ userId: id(), items: [line()] }).validate().then(
        () => 'ok',
        () => 'bad',
      ),
    ).toBe('ok');
  });

  it('keeps a rating between 1 and 5', async () => {
    const Review = defineReviewModel(db.connection);
    const base = { productId: id(), userId: id(), orderId: id(), authorName: 'Sam' };
    expect(
      await new Review({ ...base, rating: 0 }).validate().then(
        () => 'ok',
        () => 'bad',
      ),
    ).toBe('bad');
    expect(
      await new Review({ ...base, rating: 6 }).validate().then(
        () => 'ok',
        () => 'bad',
      ),
    ).toBe('bad');
    expect(
      await new Review({ ...base, rating: 4 }).validate().then(
        () => 'ok',
        () => 'bad',
      ),
    ).toBe('ok');
  });
});

describe('indexes', () => {
  it('creates the unique and filter indexes from docs/DATA-MODEL.md section 5', async () => {
    const models = [
      defineCategoryModel,
      defineProductModel,
      defineCartModel,
      defineAddressModel,
      defineOrderModel,
      definePaymentModel,
      defineWebhookEventModel,
      defineReviewModel,
    ].map((define) => define(db.connection));
    await Promise.all(models.map((model) => model.init()));
    const keysOf = async (name: string) =>
      (await db.connection.collection(name).indexes()).map((index) =>
        Object.keys(index.key).join(','),
      );

    expect(await keysOf('categories')).toEqual(expect.arrayContaining(['slug', 'name']));
    expect(await keysOf('products')).toEqual(
      expect.arrayContaining([
        'slug',
        'sku',
        'gtin',
        'archived,createdAt,_id',
        'archived,categoryId,createdAt,_id',
        'archived,minAge,name,_id',
        'archived,priceMinor',
      ]),
    );
    expect(await keysOf('carts')).toContain('userId');
    expect(await keysOf('orders')).toEqual(
      expect.arrayContaining([
        'orderNumber',
        'paymentId',
        'userId,idempotencyKey',
        'userId,createdAt,_id',
        'status,createdAt,_id',
        'createdAt,_id',
      ]),
    );
    expect(await keysOf('payments')).toEqual(
      expect.arrayContaining(['userId,idempotencyKey', 'provider,providerRef']),
    );
    expect(await keysOf('webhookEvents')).toEqual(
      expect.arrayContaining(['provider,eventId', 'processedAt']),
    );
    expect(await keysOf('reviews')).toEqual(
      expect.arrayContaining([
        'productId,userId',
        'productId,status,createdAt,_id',
        'status,createdAt,_id',
        'userId',
      ]),
    );
  });

  it('refuses a duplicate category name that differs only in case', async () => {
    const Category = defineCategoryModel(db.connection);
    await Category.init();
    await Category.create({ name: 'Board Games', slug: 'board-games' });
    await expect(Category.create({ name: 'board games', slug: 'other' })).rejects.toThrow(
      /duplicate key/,
    );
  });

  it('allows two products without a barcode but not two with the same one', async () => {
    const Product = defineProductModel(db.connection);
    await Product.init();
    await Product.create({ ...product(), slug: 'a', sku: 'A' });
    await Product.create({ ...product(), slug: 'b', sku: 'B' });
    await Product.create({ ...product(), slug: 'c', sku: 'C', gtin: '4006381333931' });
    await expect(
      Product.create({ ...product(), slug: 'd', sku: 'D', gtin: '4006381333931' }),
    ).rejects.toThrow(/duplicate key/);
  });
});

describe('order numbers', () => {
  it('formats with six digits', () => {
    expect(formatOrderNumber(42)).toBe('PP-000042');
    expect(formatOrderNumber(1234567)).toBe('PP-1234567');
  });

  it('gives each of many simultaneous callers a different number', async () => {
    const numbers = await Promise.all(
      Array.from({ length: 20 }, () => nextOrderNumber(db.connection)),
    );
    expect(new Set(numbers).size).toBe(20);
    expect(numbers.every((n) => /^PP-\d{6}$/.test(n))).toBe(true);
  });
});

describe('transactions', () => {
  it('rolls back everything when the work throws', async () => {
    const Category = defineCategoryModel(db.connection);
    await Category.init();
    await expect(
      db.runInTransaction(async (tx) => {
        await Category.create([{ name: 'Rolled back', slug: 'rolled-back' }], {
          session: tx as never,
        });
        throw new Error('stop');
      }),
    ).rejects.toThrow('stop');
    expect(await Category.countDocuments({ slug: 'rolled-back' })).toBe(0);
  });

  it('runs the work again after a write conflict and ends with the right total', async () => {
    const Counter = db.connection.collection('conflict');
    await Counter.insertOne({ _id: 'c' as never, value: 0 });
    let attempts = 0;
    const bump = () =>
      db.runInTransaction(async (tx) => {
        attempts++;
        const session = tx as never;
        const doc = await Counter.findOne({ _id: 'c' as never }, { session });
        await new Promise((resolve) => setTimeout(resolve, 20));
        await Counter.updateOne(
          { _id: 'c' as never },
          { $set: { value: (doc?.value ?? 0) + 1 } },
          { session },
        );
      });
    await Promise.all([bump(), bump(), bump()]);
    expect((await Counter.findOne({ _id: 'c' as never }))?.value).toBe(3);
    expect(attempts).toBeGreaterThan(3);
  });
});

describe('migrations', () => {
  it('runs each migration once, in order, and skips ones already done', async () => {
    const order: string[] = [];
    const migrations = [
      { id: '0002-b', up: async () => void order.push('b') },
      { id: '0001-a', up: async () => void order.push('a') },
    ];
    expect(await runMigrations(db.connection, migrations)).toEqual(['0001-a', '0002-b']);
    expect(await runMigrations(db.connection, migrations)).toEqual([]);
    expect(order).toEqual(['a', 'b']);
  });

  it('refuses two migrations with the same id', async () => {
    const same = { id: '0009-x', up: async () => {} };
    await expect(runMigrations(db.connection, [same, same])).rejects.toThrow('share an id');
  });
});
