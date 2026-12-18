import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';
import { randomUUID } from 'node:crypto';

let shop: Shop;
let admin: Shopper;
let categoryId: string;
beforeAll(async () => {
  shop = await startShop();
  admin = await shop.admin();
  categoryId = (await admin.get('/admin/categories')).body.data[0].id;
}, 60_000);
afterAll(() => shop.close());

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 70, 73, 70, 0]);

/** Asks for an upload address, then puts a file there the way the browser would. */
async function uploaded(body: Buffer = JPEG, contentType = 'image/jpeg') {
  const ticket = await admin.post('/admin/uploads', { contentType, size: body.length });
  expect(ticket.status).toBe(200);
  await shop.storage.put(ticket.body.data.key, body, contentType);
  return ticket.body.data.key as string;
}

const game = async (over: Record<string, unknown> = {}) => ({
  name: 'Mountain Dash',
  brand: 'Peak Games',
  sku: `SKU-${randomUUID().slice(0, 8)}`,
  description: 'Race to the top.',
  categoryId,
  boxAge: 6,
  minPlayers: 2,
  maxPlayers: 4,
  playTimeMin: 20,
  playTimeMax: 30,
  priceMinor: 59900,
  stock: 7,
  hasSmallParts: false,
  images: [{ key: await uploaded(), alt: 'Mountain Dash box' }],
  ...over,
});

describe('admin products (ADM-1, ADM-6)', () => {
  it('creates a game that is on the store and in the filters straight away', async () => {
    const res = await admin.post('/admin/products', await game());
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      slug: 'mountain-dash',
      boxAge: 6,
      minAge: 8,
      archived: false,
      hasOrders: false,
      version: 0,
    });
    const visitor = shop.visitor();
    expect((await visitor.get('/products/mountain-dash')).status).toBe(200);
    const filtered = await visitor.get('/products?age=8&playersMin=4&playersMax=4&q=mountain');
    expect(filtered.body.data.map((p: { slug: string }) => p.slug)).toEqual(['mountain-dash']);
  });

  it('gives a second game with the same name its own address', async () => {
    const res = await admin.post('/admin/products', await game({ name: 'Mountain Dash' }));
    expect(res.body.data.slug).toBe('mountain-dash-2');
  });

  it('refuses a repeated SKU with a message under the field', async () => {
    const first = await admin.post('/admin/products', await game({ name: 'Sku One' }));
    const res = await admin.post(
      '/admin/products',
      await game({ name: 'Sku Two', sku: first.body.data.sku }),
    );
    expect([res.status, res.body.error.code]).toEqual([409, 'DUPLICATE']);
    expect(res.body.error.fields.sku).toMatch(/SKU/);
  });

  it('checks the fields, and that the category exists', async () => {
    const bad = await admin.post('/admin/products', await game({ priceMinor: 0, minPlayers: 5 }));
    expect(bad.status).toBe(400);
    expect(bad.body.error.fields).toMatchObject({
      priceMinor: expect.any(String),
      maxPlayers: expect.any(String),
    });
    const nocat = await admin.post('/admin/products', await game({ categoryId: 'a'.repeat(24) }));
    expect(nocat.body.error.fields.categoryId).toBeTruthy();
  });

  it('lists with search by name or SKU, and filters by category and archived', async () => {
    const made = await admin.post(
      '/admin/products',
      await game({ name: 'Zebra Zoom', sku: 'ZZ-9' }),
    );
    const byName = await admin.get('/admin/products?q=zebra');
    expect(byName.body.data.map((p: { id: string }) => p.id)).toEqual([made.body.data.id]);
    const bySku = await admin.get('/admin/products?q=zz-9');
    expect(bySku.body.data).toHaveLength(1);
    const slug = (await admin.get('/admin/categories')).body.data[0].slug;
    const inCategory = await admin.get(`/admin/products?category=${slug}&pageSize=100`);
    expect(
      inCategory.body.data.every((p: { categoryId: string }) => p.categoryId === categoryId),
    ).toBe(true);
    expect((await admin.get('/admin/products?archived=true')).body.data).toHaveLength(0);
  });

  it('edits a game, keeps its address, and refuses a stale version', async () => {
    const made = (await admin.post('/admin/products', await game({ name: 'Edit Me' }))).body.data;
    const res = await admin.patch(`/admin/products/${made.id}`, {
      name: 'Edited Name',
      priceMinor: 65000,
      boxAge: 9,
      version: made.version,
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      name: 'Edited Name',
      slug: 'edit-me',
      priceMinor: 65000,
      minAge: 12,
      version: 1,
    });
    const stale = await admin.patch(`/admin/products/${made.id}`, {
      stock: 1,
      stockWas: 7,
      version: 0,
    });
    expect([stale.status, stale.body.error.code]).toEqual([409, 'STALE_VERSION']);
    expect((await admin.get(`/admin/products/${made.id}`)).body.data.stock).toBe(7);
  });

  it('refuses an edit that leaves the player range backwards', async () => {
    const made = (await admin.post('/admin/products', await game({ name: 'Range Test' }))).body
      .data;
    const res = await admin.patch(`/admin/products/${made.id}`, { minPlayers: 6, version: 0 });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.maxPlayers).toBeTruthy();
  });
});

describe('pictures (docs/API.md §9)', () => {
  it('hands out an upload address for a JPG, PNG or WebP of up to 2 MB, and nothing else', async () => {
    const ok = await admin.post('/admin/uploads', { contentType: 'image/webp', size: 1000 });
    expect(ok.body.data).toMatchObject({ key: expect.stringMatching(/^products\/.+\.webp$/) });
    expect(new Date(ok.body.data.expiresAt).getTime()).toBeGreaterThan(Date.now());
    const gif = await admin.post('/admin/uploads', { contentType: 'image/gif', size: 1000 });
    const big = await admin.post('/admin/uploads', {
      contentType: 'image/png',
      size: 3 * 1024 * 1024,
    });
    expect([gif.status, big.status]).toEqual([400, 400]);
  });

  it('refuses and deletes a file that says it is a JPG but is not', async () => {
    const key = await uploaded(Buffer.from('not an image at all'), 'image/jpeg');
    const res = await admin.post('/admin/products', await game({ images: [{ key, alt: 'x' }] }));
    expect(res.status).toBe(400);
    expect(res.body.error.fields.images).toBeTruthy();
    expect(shop.storage.files.has(key)).toBe(false);
  });

  it('refuses a key that was never uploaded, and one that is not one of ours', async () => {
    const never = await admin.post(
      '/admin/products',
      await game({ images: [{ key: 'products/never-uploaded.jpg', alt: 'x' }] }),
    );
    const foreign = await admin.post(
      '/admin/products',
      await game({ images: [{ key: '../../etc/passwd', alt: 'x' }] }),
    );
    expect([never.status, foreign.status]).toEqual([400, 400]);
  });

  it('removes a picture file when it is replaced on a game', async () => {
    const made = (await admin.post('/admin/products', await game({ name: 'Swap Pics' }))).body.data;
    const oldKey = made.images[0].key as string;
    const newKey = await uploaded();
    const res = await admin.patch(`/admin/products/${made.id}`, {
      images: [{ key: newKey, alt: 'New box' }],
      version: made.version,
    });
    expect(res.status).toBe(200);
    expect(shop.storage.files.has(oldKey)).toBe(false);
    expect(shop.storage.files.has(newKey)).toBe(true);
  });
});

describe('delete, archive and restore (ADM-2)', () => {
  it('deletes a game that was never ordered, and its pictures', async () => {
    const made = (await admin.post('/admin/products', await game({ name: 'Never Sold' }))).body
      .data;
    const key = made.images[0].key as string;
    const res = await admin.delete(`/admin/products/${made.id}`);
    expect(res.body.data).toEqual({ outcome: 'deleted' });
    expect((await admin.get(`/admin/products/${made.id}`)).status).toBe(404);
    expect(shop.storage.files.has(key)).toBe(false);
  });

  it('archives a game that was ordered, hides it from the store, and restores it', async () => {
    const buyer = await shop.shopper();
    const sold = (await admin.post('/admin/products', await game({ name: 'Sold Once' }))).body.data;
    await buyer.put(`/cart/items/${sold.id}`, { quantity: 1 });
    const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id;
    const order = await buyer.placeOrder({
      addressId,
      idempotencyKey: randomUUID(),
      payment: { provider: 'fake' },
    });
    expect(order.status).toBe(201);
    expect((await admin.get(`/admin/products/${sold.id}`)).body.data.hasOrders).toBe(true);

    const res = await admin.delete(`/admin/products/${sold.id}`);
    expect(res.body.data).toEqual({ outcome: 'archived' });
    expect((await shop.visitor().get('/products/sold-once')).status).toBe(404);
    const shown = await admin.get('/admin/products?archived=true');
    expect(shown.body.data.map((p: { id: string }) => p.id)).toContain(sold.id);

    const restored = await admin.post(`/admin/products/${sold.id}/restore`);
    expect(restored.body.data.archived).toBe(false);
    expect((await shop.visitor().get('/products/sold-once')).status).toBe(200);
  });

  it('answers 404 for a game that does not exist', async () => {
    const id = 'b'.repeat(24);
    const results = [
      (await admin.delete(`/admin/products/${id}`)).status,
      (await admin.post(`/admin/products/${id}/restore`)).status,
      (await admin.patch(`/admin/products/${id}`, { version: 0 })).status,
    ];
    expect(results).toEqual([404, 404, 404]);
  });
});
