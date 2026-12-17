import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());

/** What an admin's form holds: the game as read, with 7 in stock. */
async function opened() {
  const admin = await shop.admin();
  const [first] = (await admin.get('/admin/products')).body.data as { id: string; slug: string }[];
  await shop.setStock(first!.slug, 7);
  const form = (await admin.get(`/admin/products/${first!.id}`)).body.data;
  return { admin, slug: first!.slug, id: first!.id, form };
}

/** A shopper buys two of it, so the stock is 5 while the admin's form still says 7. */
async function sellTwo(id: string) {
  const buyer: Shopper = await shop.shopper();
  await buyer.put(`/cart/items/${id}`, { quantity: 2 });
  const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id as string;
  const res = await buyer.placeOrder({
    addressId,
    idempotencyKey: randomUUID(),
    payment: { provider: 'fake' },
  });
  expect(res.status).toBe(201);
}

describe('editing a game while it sells (STK-1)', () => {
  it('a save that does not change the stock leaves the stock the sales left', async () => {
    const { admin, slug, id, form } = await opened();
    await sellTwo(id);
    expect((await shop.product(slug)).stock).toBe(5);
    // The form still shows 7. The admin only fixes the description and sends the whole form back.
    const saved = await admin.patch(`/admin/products/${id}`, {
      description: 'A new description.',
      stock: form.stock,
      stockWas: form.stock,
      version: form.version,
    });
    expect(saved.status).toBe(200);
    expect(saved.body.data.stock).toBe(5);
    expect((await shop.product(slug)).stock).toBe(5);
  });

  it('a stock the admin sets is saved when nothing sold meanwhile', async () => {
    const { admin, slug, id, form } = await opened();
    const saved = await admin.patch(`/admin/products/${id}`, {
      stock: 20,
      stockWas: form.stock,
      version: form.version,
    });
    expect(saved.status).toBe(200);
    expect((await shop.product(slug)).stock).toBe(20);
  });

  it('a stock the admin sets is refused when a sale changed it first, and says what it is now', async () => {
    const { admin, slug, id, form } = await opened();
    await sellTwo(id);
    const refused = await admin.patch(`/admin/products/${id}`, {
      stock: 20,
      stockWas: form.stock,
      version: form.version,
    });
    expect([refused.status, refused.body.error.code]).toEqual([409, 'STALE_STOCK']);
    expect(refused.body.error.message).toContain('now 5');
    expect((await shop.product(slug)).stock).toBe(5);
    // Having read the new stock, the same change goes through.
    const again = await admin.patch(`/admin/products/${id}`, {
      stock: 20,
      stockWas: 5,
      version: form.version,
    });
    expect(again.status).toBe(200);
    expect((await shop.product(slug)).stock).toBe(20);
  });

  it('a stock without the stock that was read is refused', async () => {
    const { admin, id, form } = await opened();
    const res = await admin.patch(`/admin/products/${id}`, { stock: 3, version: form.version });
    expect(res.status).toBe(400);
  });

  it('a save without a stock never touches it', async () => {
    const { admin, slug, id, form } = await opened();
    await sellTwo(id);
    const res = await admin.patch(`/admin/products/${id}`, {
      description: 'Only the words changed.',
      version: form.version,
    });
    expect(res.status).toBe(200);
    expect((await shop.product(slug)).stock).toBe(5);
  });
});
