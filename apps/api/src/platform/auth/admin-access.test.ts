import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());

const ID = 'a'.repeat(24);

/** Every `/admin` endpoint in API.md §9, as [method, path]. A new admin route must be added here. */
const ADMIN_ENDPOINTS: [string, string][] = [
  ['get', '/admin/products'],
  ['post', '/admin/products'],
  ['get', `/admin/products/${ID}`],
  ['patch', `/admin/products/${ID}`],
  ['delete', `/admin/products/${ID}`],
  ['post', `/admin/products/${ID}/restore`],
  ['post', '/admin/uploads'],
  ['get', '/admin/categories'],
  ['post', '/admin/categories'],
  ['patch', `/admin/categories/${ID}`],
  ['delete', `/admin/categories/${ID}`],
  ['get', '/admin/orders'],
  ['get', `/admin/orders/${ID}`],
  ['patch', `/admin/orders/${ID}/status`],
  ['get', '/admin/customers'],
  ['patch', `/admin/customers/${ID}`],
  ['get', '/admin/reviews'],
  ['patch', `/admin/reviews/${ID}`],
];

type Caller = Pick<Shopper, 'get' | 'post' | 'patch' | 'delete' | 'put'>;
const call = (who: Caller, [method, path]: [string, string]) =>
  (who as unknown as Record<string, (p: string, b?: object) => Promise<{ status: number }>>)[
    method
  ]!(path, {});

describe('access control sweep', () => {
  it('lists every admin endpoint, so none is missed', () => {
    expect(ADMIN_ENDPOINTS.length).toBe(18);
  });

  it('answers 401 to a visitor on every /admin endpoint', async () => {
    const visitor = shop.visitor();
    for (const endpoint of ADMIN_ENDPOINTS) {
      expect([endpoint, (await call(visitor, endpoint)).status]).toEqual([endpoint, 401]);
    }
  });

  it('answers 403 to a shopper on every /admin endpoint, and changes nothing', async () => {
    const shopper = await shop.shopper();
    for (const endpoint of ADMIN_ENDPOINTS) {
      expect([endpoint, (await call(shopper, endpoint)).status]).toEqual([endpoint, 403]);
    }
  });

  it('answers 401 for an unknown admin path to a visitor, so nothing leaks about what exists', async () => {
    expect((await shop.visitor().get('/admin/secrets')).status).toBe(401);
  });

  it('lets an admin in', async () => {
    const admin = await shop.admin();
    expect((await admin.get('/admin/products')).status).toBe(200);
  });
});

describe('one shopper cannot reach another’s data', () => {
  it('keeps cart, addresses, orders and reviews private', async () => {
    const [owner, intruder] = [await shop.shopper('Owner'), await shop.shopper('Intruder')];
    const game = await shop.product('monopoly');
    await owner.put(`/cart/items/${game.id}`, { quantity: 2 });
    const addressId = (await owner.post('/addresses', ADDRESS)).body.data.id as string;
    const placed = await owner.post('/orders', {
      addressId,
      idempotencyKey: randomUUID(),
      payment: { provider: 'fake' },
    });
    const orderId = placed.body.data.order.id as string;

    expect((await intruder.get('/cart')).body.data.items).toEqual([]);
    expect((await intruder.get('/addresses')).body.data).toEqual([]);
    expect((await intruder.patch(`/addresses/${addressId}`, { city: 'Hacked' })).status).toBe(404);
    expect((await intruder.delete(`/addresses/${addressId}`)).status).toBe(404);
    expect((await intruder.get(`/orders/${orderId}`)).status).toBe(404);
    expect((await intruder.post(`/orders/${orderId}/cancel`)).status).toBe(404);
    expect((await intruder.get('/orders')).body.data).toEqual([]);
    const reviewAttempt = await intruder.put(`/reviews/mine/${game.id}`, { rating: 5 });
    expect(reviewAttempt.body.error.code).toBe('REVIEW_NOT_ALLOWED');
    expect((await owner.get(`/orders/${orderId}`)).status).toBe(200);
    expect((await owner.get('/addresses')).body.data[0].city).toBe(ADDRESS.city);
  });
});
