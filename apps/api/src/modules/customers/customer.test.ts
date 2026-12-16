import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { startShop, type Shop, type Shopper } from '../../../test/shop-fixture';
import { ALLOWED_ORIGIN } from '../../../test/test-settings';

let shop: Shop;
let admin: Shopper;
beforeAll(async () => {
  shop = await startShop();
  admin = await shop.admin('Boss Admin');
}, 60_000);
afterAll(() => shop.close());

describe('admin customers (ADM-5)', () => {
  it('lists people with a search on name or email, and pages with a cursor', async () => {
    await shop.shopper('Zara Findable');
    await shop.shopper('Other Person');
    const found = await admin.get('/admin/customers?q=zara');
    expect(found.body.data).toHaveLength(1);
    expect(found.body.data[0]).toMatchObject({ name: 'Zara Findable', disabled: false });
    expect(found.body.data[0]).not.toHaveProperty('role');
    const one = await admin.get('/admin/customers?limit=1');
    expect(one.body.data).toHaveLength(1);
    expect(one.body.meta.nextCursor).toBeTruthy();
    const two = await admin.get(`/admin/customers?limit=1&cursor=${one.body.meta.nextCursor}`);
    expect(two.body.data[0].id).not.toBe(one.body.data[0].id);
  });

  it('disables a customer: their session stops working and they cannot log in; enabling restores it', async () => {
    const email = `${randomUUID().slice(0, 8)}@example.com`;
    const person = await shop.c.identity.createUser({
      name: 'To Disable',
      email,
      password: 'a-long-test-password',
    });
    const agent = request.agent(shop.c.app);
    const login = (internalKey = 'test-internal-key-123456') =>
      agent
        .post('/api/auth/sign-in/email')
        .set('Origin', ALLOWED_ORIGIN)
        .set('X-Internal-Key', internalKey)
        .send({ email, password: 'a-long-test-password' });
    expect((await login()).status).toBe(200);
    expect((await agent.get('/api/v1/cart')).status).toBe(200);

    const off = await admin.patch(`/admin/customers/${person.id}`, { disabled: true });
    expect(off.body.data).toMatchObject({ id: person.id, disabled: true });
    const cart = await agent.get('/api/v1/cart');
    expect(cart.status).toBe(401);
    expect((await login()).status).not.toBe(200);

    await admin.patch(`/admin/customers/${person.id}`, { disabled: false });
    expect((await login()).status).toBe(200);
    expect((await agent.get('/api/v1/cart')).status).toBe(200);
  });

  it('refuses to let an admin disable their own account', async () => {
    const me = (await admin.get('/admin/customers?q=boss')).body.data[0];
    const res = await admin.patch(`/admin/customers/${me.id}`, { disabled: true });
    expect([res.status, res.body.error.code]).toEqual([409, 'INVALID_STATE']);
    expect((await admin.get('/admin/customers')).status).toBe(200);
  });

  it('answers 404 for someone who does not exist, and 400 for a missing flag', async () => {
    expect((await admin.patch('/admin/customers/nobody', { disabled: true })).status).toBe(404);
    const me = (await admin.get('/admin/customers?q=boss')).body.data[0];
    expect((await admin.patch(`/admin/customers/${me.id}`, {})).status).toBe(400);
  });
});
