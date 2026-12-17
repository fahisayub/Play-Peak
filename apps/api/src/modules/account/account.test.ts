import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';
import { ALLOWED_ORIGIN } from '../../../test/test-settings';

let shop: Shop;
let admin: Shopper;
beforeAll(async () => {
  shop = await startShop();
  admin = await shop.admin('Only Admin');
}, 60_000);
afterAll(() => shop.close());

const PASSWORD = 'a-long-test-password';
const KEY = 'test-internal-key-123456';

/** A shopper made here, so the test knows the email and can try to log in again. */
async function person(name = 'Closing Soon') {
  const email = `${randomUUID().slice(0, 8)}@example.com`;
  const user = await shop.c.identity.createUser({ name, email, password: PASSWORD });
  const agent = request.agent(shop.c.app);
  const logIn = (password = PASSWORD) =>
    agent
      .post('/api/auth/sign-in/email')
      .set('Origin', ALLOWED_ORIGIN)
      .set('X-Internal-Key', KEY)
      .send({ email, password });
  await logIn();
  const call = {
    get: (path: string) => agent.get(`/api/v1${path}`),
    post: (path: string, body: object = {}) =>
      agent.post(`/api/v1${path}`).set('Origin', ALLOWED_ORIGIN).send(body),
    put: (path: string, body: object = {}) =>
      agent.put(`/api/v1${path}`).set('Origin', ALLOWED_ORIGIN).send(body),
    /** Pays for the cart as it is, sending the total the cart shows. */
    placeOrder: async (body: object) => {
      const cart = await agent.get('/api/v1/cart');
      return agent
        .post('/api/v1/orders')
        .set('Origin', ALLOWED_ORIGIN)
        .send({ expectedTotalMinor: Math.max(1, cart.body.data.totalMinor), ...body });
    },
  };
  return { id: user.id, email, agent, logIn, ...call };
}

describe('close an account (ACC-2)', () => {
  it('needs the right password and changes nothing without it', async () => {
    const me = await person();
    const res = await me.post('/account/close', { password: 'wrong-password-1' });
    expect([res.status, res.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
    expect(res.body.error.fields.password).toBeTruthy();
    expect((await me.get('/cart')).status).toBe(200);
    expect((await shop.visitor().post('/account/close', { password: PASSWORD })).status).toBe(401);
  });

  it('removes cart, addresses and reviews, takes the review out of the rating, and ends every session', async () => {
    const me = await person('Meena Closer');
    const game = await shop.product('monopoly');
    await me.put(`/cart/items/${game.id}`, { quantity: 1 });
    const addressId = (await me.post('/addresses', ADDRESS)).body.data.id;
    const order = await me.placeOrder({
      addressId,
      idempotencyKey: randomUUID(),
      payment: { provider: 'fake' },
    });
    const orderId = order.body.data.order.id as string;
    for (const status of ['packed', 'shipped', 'delivered'])
      await admin.patch(`/admin/orders/${orderId}/status`, { status });
    await me.put(`/reviews/mine/${game.id}`, { rating: 5 });
    const waiting = (await admin.get('/admin/reviews?limit=100')).body.data.find(
      (r: { productId: string }) => r.productId === game.id,
    );
    await admin.patch(`/admin/reviews/${waiting.id}`, {
      status: 'published',
      version: waiting.version,
    });
    await me.put(`/cart/items/${(await shop.product('ballaroo')).id}`, { quantity: 1 });
    await me.post('/addresses', ADDRESS);
    expect((await shop.visitor().get('/products/monopoly')).body.data.ratingCount).toBe(1);

    const res = await me.post('/account/close', { password: PASSWORD });
    expect(res.body.data).toEqual({ outcome: 'closed' });

    expect((await me.get('/cart')).status).toBe(401);
    expect((await me.logIn()).status).not.toBe(200);
    expect((await shop.visitor().get('/products/monopoly')).body.data.ratingCount).toBe(0);
    expect((await shop.visitor().get('/products/monopoly/reviews')).body.data).toEqual([]);
    const { c } = shop;
    const afterwards = await c.identity.getUser(me.id);
    expect(afterwards?.name).not.toBe('Meena Closer');
    expect(afterwards?.email).not.toBe(me.email);
    expect(afterwards?.closedAt).toBeInstanceOf(Date);
  });

  it('keeps the orders, and the admin can still open them', async () => {
    const me = await person('Order Keeper');
    const game = await shop.product('ballaroo');
    await me.put(`/cart/items/${game.id}`, { quantity: 1 });
    const addressId = (await me.post('/addresses', ADDRESS)).body.data.id;
    const placed = await me.placeOrder({
      addressId,
      idempotencyKey: randomUUID(),
      payment: { provider: 'fake' },
    });
    const orderId = placed.body.data.order.id as string;
    await me.post('/account/close', { password: PASSWORD });
    const seen = await admin.get(`/admin/orders/${orderId}`);
    expect(seen.status).toBe(200);
    expect(seen.body.data.items[0].name).toBe(game.name);
    expect(seen.body.data.address.line).toBe(ADDRESS.line);
    expect(seen.body.data.customer?.name).not.toBe('Order Keeper');
  });

  it('refuses to close the last admin account, and lets a second one close', async () => {
    // The seed made an admin too; close that one first so this test's admin is the only one.
    const seeded = (await shop.c.identity.listUsers({ q: 'admin@example.com', limit: 5 }))
      .users[0]!;
    await shop.c.identity.anonymise(seeded.id);
    const res = await admin.post('/account/close', { password: PASSWORD });
    expect([res.status, res.body.error.code]).toEqual([409, 'INVALID_STATE']);
    expect((await admin.get('/admin/categories')).status).toBe(200);
    const second = await shop.admin('Second Admin');
    expect((await second.post('/account/close', { password: PASSWORD })).status).toBe(200);
  });
});

describe('name and password (ACC-1)', () => {
  it('changes the name', async () => {
    const me = await person('Old Name');
    const res = await me.agent
      .post('/api/auth/update-user')
      .set('Origin', ALLOWED_ORIGIN)
      .send({ name: 'New Name' });
    expect(res.status).toBe(200);
    expect((await shop.c.identity.getUser(me.id))?.name).toBe('New Name');
  });

  it('changes the password with the current one, and signs the other sessions out', async () => {
    const me = await person();
    const other = request.agent(shop.c.app);
    await other
      .post('/api/auth/sign-in/email')
      .set('Origin', ALLOWED_ORIGIN)
      .set('X-Internal-Key', KEY)
      .send({ email: me.email, password: PASSWORD });
    expect((await other.get('/api/v1/cart')).status).toBe(200);

    const wrong = await me.agent
      .post('/api/auth/change-password')
      .set('Origin', ALLOWED_ORIGIN)
      .send({
        currentPassword: 'nope-nope-1',
        newPassword: 'another-long-pass-1',
        revokeOtherSessions: true,
      });
    expect(wrong.status).not.toBe(200);
    const ok = await me.agent.post('/api/auth/change-password').set('Origin', ALLOWED_ORIGIN).send({
      currentPassword: PASSWORD,
      newPassword: 'another-long-pass-1',
      revokeOtherSessions: true,
    });
    expect(ok.status).toBe(200);
    expect((await other.get('/api/v1/cart')).status).toBe(401);
    expect((await me.logIn(PASSWORD)).status).not.toBe(200);
    expect((await me.logIn('another-long-pass-1')).status).toBe(200);
  });
});
