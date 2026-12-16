import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
let admin: Shopper;
beforeAll(async () => {
  shop = await startShop();
  admin = await shop.admin();
}, 60_000);
afterAll(() => shop.close());

describe('admin categories (ADM-3)', () => {
  it('lists every category with how many games it holds', async () => {
    const res = await admin.get('/admin/categories');
    expect(res.status).toBe(200);
    const total = res.body.data.reduce(
      (sum: number, c: { productCount: number }) => sum + c.productCount,
      0,
    );
    expect(res.body.data.length).toBeGreaterThanOrEqual(4);
    expect(total).toBeGreaterThanOrEqual(33);
  });

  it('adds a category, which appears in the public list at once', async () => {
    const res = await admin.post('/admin/categories', {
      name: 'Card Games',
      description: 'Cards.',
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      name: 'Card Games',
      slug: 'card-games',
      productCount: 0,
    });
    const pub = await shop.visitor().get('/categories');
    expect(pub.body.data.map((c: { slug: string }) => c.slug)).toContain('card-games');
  });

  it('refuses a repeated name, whatever the case', async () => {
    const res = await admin.post('/admin/categories', { name: 'card GAMES' });
    expect([res.status, res.body.error.code]).toEqual([409, 'DUPLICATE']);
    expect(res.body.error.fields.name).toMatch(/already a category/);
  });

  it('renames a category and the public list shows the new name, with the address unchanged', async () => {
    const made = await admin.post('/admin/categories', { name: 'Old Name' });
    const res = await admin.patch(`/admin/categories/${made.body.data.id}`, { name: 'New Name' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'New Name', slug: 'old-name' });
    const pub = await shop.visitor().get('/categories');
    expect(pub.body.data.find((c: { slug: string }) => c.slug === 'old-name').name).toBe(
      'New Name',
    );
  });

  it('refuses to rename onto another category’s name', async () => {
    const made = await admin.post('/admin/categories', { name: 'Another One' });
    const res = await admin.patch(`/admin/categories/${made.body.data.id}`, { name: 'Puzzles' });
    expect([res.status, res.body.error.code]).toEqual([409, 'DUPLICATE']);
  });

  it('deletes an unused category', async () => {
    const made = await admin.post('/admin/categories', { name: 'Temporary' });
    const res = await admin.delete(`/admin/categories/${made.body.data.id}`);
    expect(res.body.data).toEqual({ outcome: 'deleted' });
    expect((await admin.delete(`/admin/categories/${made.body.data.id}`)).status).toBe(404);
  });

  it('refuses to delete a category that still has games, archived ones included', async () => {
    const list = (await admin.get('/admin/categories')).body.data as {
      id: string;
      productCount: number;
    }[];
    const used = list.find((c) => c.productCount > 0)!;
    const res = await admin.delete(`/admin/categories/${used.id}`);
    expect([res.status, res.body.error.code]).toEqual([409, 'CATEGORY_IN_USE']);
    expect(res.body.error.message).toMatch(/Move its products first/);
  });

  it('checks the name', async () => {
    const res = await admin.post('/admin/categories', { name: '   ' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.name).toBeTruthy();
  });
});
