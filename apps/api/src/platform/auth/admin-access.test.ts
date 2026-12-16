import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { can, type Permission, type UserRole } from '@playpeak/shared';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());

const ID = 'a'.repeat(24);

/** Every `/admin` endpoint in API.md §9, as [method, path, the permission it needs]. A new admin route must be added here. */
const ADMIN_ENDPOINTS: [string, string, Permission][] = [
  ['get', '/admin/products', 'catalogue:manage'],
  ['post', '/admin/products', 'catalogue:manage'],
  ['get', `/admin/products/${ID}`, 'catalogue:manage'],
  ['patch', `/admin/products/${ID}`, 'catalogue:manage'],
  ['delete', `/admin/products/${ID}`, 'catalogue:manage'],
  ['post', `/admin/products/${ID}/restore`, 'catalogue:manage'],
  ['post', '/admin/uploads', 'catalogue:manage'],
  ['get', '/admin/categories', 'catalogue:manage'],
  ['post', '/admin/categories', 'catalogue:manage'],
  ['patch', `/admin/categories/${ID}`, 'catalogue:manage'],
  ['delete', `/admin/categories/${ID}`, 'catalogue:manage'],
  ['get', '/admin/orders', 'orders:manage'],
  ['get', `/admin/orders/${ID}`, 'orders:manage'],
  ['patch', `/admin/orders/${ID}/status`, 'orders:manage'],
  ['get', '/admin/customers', 'customers:view'],
  ['patch', `/admin/customers/${ID}`, 'customers:disable'],
  ['get', '/admin/reviews', 'reviews:moderate'],
  ['patch', `/admin/reviews/${ID}`, 'reviews:moderate'],
  ['get', '/admin/team', 'team:manage'],
  ['post', '/admin/team', 'team:manage'],
  ['get', '/admin/team/changes', 'team:manage'],
  ['patch', `/admin/team/${ID}`, 'team:manage'],
  ['delete', `/admin/team/${ID}`, 'team:manage'],
];

type Caller = Pick<Shopper, 'get' | 'post' | 'patch' | 'delete' | 'put'>;
const call = (who: Caller, [method, path]: [string, string, Permission]) =>
  (who as unknown as Record<string, (p: string, b?: object) => Promise<{ status: number }>>)[
    method
  ]!(path, {});

/** What each role must get on one endpoint: refused, or let through to the route's own answer (never 401 or 403). */
async function refusedStatuses(who: Caller, role: UserRole) {
  const out: [string, string, number | 'through'][] = [];
  for (const endpoint of ADMIN_ENDPOINTS) {
    const { status } = await call(who, endpoint);
    const refused = status === 401 || status === 403;
    const expected = can(role, endpoint[2]) ? 'through' : 403;
    out.push([endpoint[0], endpoint[1], refused ? status : 'through']);
    expect([endpoint[0], endpoint[1], refused ? status : 'through']).toEqual([
      endpoint[0],
      endpoint[1],
      expected,
    ]);
  }
  return out;
}

describe('access control sweep', () => {
  it('lists every admin endpoint, so none is missed', () => {
    expect(ADMIN_ENDPOINTS.length).toBe(23);
  });

  it('answers 401 to a visitor on every /admin endpoint', async () => {
    const visitor = shop.visitor();
    for (const endpoint of ADMIN_ENDPOINTS) {
      expect([endpoint, (await call(visitor, endpoint)).status]).toEqual([endpoint, 401]);
    }
  });

  it('answers 403 to a shopper on every /admin endpoint', async () => {
    await refusedStatuses(await shop.shopper(), 'shopper');
  });

  it('gives a manager exactly the permissions the shared map grants, and 403 on the rest', async () => {
    await refusedStatuses(await shop.manager(), 'manager');
  });

  it('lets an admin through every /admin endpoint', async () => {
    await refusedStatuses(await shop.admin(), 'admin');
  });

  it('answers 401 for an unknown admin path to a visitor, so nothing leaks about what exists', async () => {
    expect((await shop.visitor().get('/admin/secrets')).status).toBe(401);
  });

  it('answers 403, not 404, for an unknown admin path to a shopper', async () => {
    expect((await (await shop.shopper()).get('/admin/secrets')).status).toBe(403);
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
