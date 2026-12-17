import { resolve } from 'node:path';
import { createHmac, randomUUID } from 'node:crypto';
import request from 'supertest';
import type { UserRole } from '@playpeak/shared';
import { compose, type Composition } from '../src/composition';
import { signFakeWebhook } from '../src/platform/payments/providers/fake/fake.provider';
import { createMongoCategoryRepository } from '../src/modules/categories';
import { createMongoProductRepository } from '../src/modules/products';
import { runSeed } from '../src/seed/run-seed';
import {
  createMemoryStorage,
  type MemoryStorage,
} from '../src/platform/storage/providers/memory/memory.storage';
import { ALLOWED_ORIGIN, testSettings } from './test-settings';

const PRODUCTS_FILE = resolve(import.meta.dirname, '../../../seed/products.json');
const PASSWORD = 'a-long-test-password';

export const ADDRESS = {
  name: 'Asha Rao',
  phone: '98765 43210',
  line: '12 Lake Road',
  city: 'Pune',
  state: 'Maharashtra',
  pin: '411001',
};

export interface Shop {
  c: Composition;
  /** The shop's picture storage, held in memory. */
  storage: MemoryStorage;
  /** The shop's products by slug, read fresh from the database. */
  product(slug: string): Promise<{ id: string; priceMinor: number; stock: number; name: string }>;
  setStock(slug: string, stock: number): Promise<void>;
  setPrice(slug: string, priceMinor: number): Promise<void>;
  /** A new shopper, already signed in: every call carries their cookie and the allowed origin. */
  shopper(name?: string): Promise<Shopper>;
  /** A new admin, signed in the same way. */
  admin(name?: string): Promise<Shopper>;
  /** A new manager, signed in the same way. */
  manager(name?: string): Promise<Shopper>;
  /** A visitor with no cookie, but the allowed origin. */
  visitor(): Pick<Shopper, 'get' | 'put' | 'post' | 'patch' | 'delete'>;
  /** A provider webhook, signed the way the test payment signs it. */
  webhook(event: object, signature?: string): request.Test;
  close(): Promise<void>;
}

export interface Shopper {
  id: string;
  email: string;
  get(path: string): request.Test;
  put(path: string, body?: object): request.Test;
  post(path: string, body?: object): request.Test;
  patch(path: string, body?: object): request.Test;
  delete(path: string): request.Test;
  /** Places an order for the cart as it is, sending the total the cart shows, as the shop's own pages do. */
  placeOrder(body: object): Promise<request.Response>;
}

const webhookSecret = (authSecret: string) =>
  createHmac('sha256', authSecret).update('fake-payment-webhook').digest('hex');

async function seedShop(c: Composition, storage: MemoryStorage) {
  const { connection } = c.database;
  await runSeed(
    {
      identity: c.identity,
      admin: { email: 'admin@example.com', password: PASSWORD },
      categories: createMongoCategoryRepository(connection),
      products: createMongoProductRepository(connection),
      storage,
      readImage: async () => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]),
    },
    { production: false, force: false, demo: false, productsFile: PRODUCTS_FILE },
  );
}

function visitorOf(c: Composition): ReturnType<Shop['visitor']> {
  const agent = request.agent(c.app);
  const api = (path: string) => `/api/v1${path}`;
  const send =
    (method: 'put' | 'post' | 'patch') =>
    (path: string, body: object = {}) =>
      agent[method](api(path)).set('Origin', ALLOWED_ORIGIN).send(body);
  return {
    get: (path) => agent.get(api(path)),
    put: send('put'),
    post: send('post'),
    patch: send('patch'),
    delete: (path) => agent.delete(api(path)).set('Origin', ALLOWED_ORIGIN),
  };
}

/** A new shopper, signed in through the real sign-in route, so every later call carries their cookie. */
async function signedInShopper(
  c: Composition,
  who: { internalKey: string; name: string; role?: UserRole },
): Promise<Shopper> {
  const { internalKey, name, role = 'shopper' } = who;
  const email = `${randomUUID().slice(0, 8)}@example.com`;
  const user = await c.identity.createUser({ name, email, password: PASSWORD, role });
  const agent = request.agent(c.app);
  const login = await agent
    .post('/api/auth/sign-in/email')
    .set('Origin', ALLOWED_ORIGIN)
    // Skips the sign-in limit of 5 a minute, which the tests would hit; later calls do not send it.
    .set('X-Internal-Key', internalKey)
    .send({ email, password: PASSWORD });
  if (login.status !== 200) throw new Error(`Sign-in failed: ${login.status}`);
  const api = (path: string) => `/api/v1${path}`;
  const send =
    (method: 'put' | 'post' | 'patch') =>
    (path: string, body: object = {}) =>
      agent[method](api(path)).set('Origin', ALLOWED_ORIGIN).send(body);
  return {
    id: user.id,
    email,
    get: (path) => agent.get(api(path)),
    put: send('put'),
    post: send('post'),
    patch: send('patch'),
    delete: (path) => agent.delete(api(path)).set('Origin', ALLOWED_ORIGIN),
    async placeOrder(body) {
      const cart = await agent.get(api('/cart'));
      const expectedTotalMinor = Math.max(1, cart.body.data?.totalMinor ?? 1);
      return agent
        .post(api('/orders'))
        .set('Origin', ALLOWED_ORIGIN)
        .send({ expectedTotalMinor, ...body });
    },
  };
}

export async function startShop(overrides: Record<string, string> = {}): Promise<Shop> {
  const settings = testSettings(overrides);
  const storage = createMemoryStorage();
  const c = await compose(settings, { storage });
  // A unique index is built in the background; wait for it so a test about duplicates never races it.
  await Promise.all(Object.values(c.database.connection.models).map((model) => model.init()));
  // The raw collection, so tests can change stock and price without importing the model (which stays private).
  const products = c.database.connection.collection('products');
  await seedShop(c, storage);
  const find = async (slug: string) => {
    const doc = await products.findOne({ slug });
    if (!doc) throw new Error(`No seed product ${slug}`);
    return {
      id: String(doc._id),
      priceMinor: doc.priceMinor as number,
      stock: doc.stock as number,
      name: doc.name as string,
    };
  };
  return {
    c,
    storage,
    product: find,
    setStock: async (slug, stock) => void (await products.updateOne({ slug }, { $set: { stock } })),
    setPrice: async (slug, priceMinor) =>
      void (await products.updateOne({ slug }, { $set: { priceMinor } })),
    shopper: (name = 'Shopper') =>
      signedInShopper(c, { internalKey: settings.INTERNAL_API_KEY, name }),
    admin: (name = 'Admin') =>
      signedInShopper(c, { internalKey: settings.INTERNAL_API_KEY, name, role: 'admin' }),
    manager: (name = 'Manager') =>
      signedInShopper(c, { internalKey: settings.INTERNAL_API_KEY, name, role: 'manager' }),
    visitor: () => visitorOf(c),
    webhook(event, signature) {
      const body = JSON.stringify(event);
      const signed = signFakeWebhook(webhookSecret(settings.BETTER_AUTH_SECRET), body);
      return request(c.app)
        .post('/api/v1/payments/webhooks/fake')
        .set('Content-Type', 'application/json')
        .set('x-fake-signature', signature ?? signed)
        .send(body);
    },
    async close() {
      await c.database.connection.dropDatabase();
      await c.database.close();
    },
  };
}
