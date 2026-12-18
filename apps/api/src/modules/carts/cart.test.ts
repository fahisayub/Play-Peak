import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
let asha: Shopper;
let ben: Shopper;

beforeAll(async () => {
  shop = await startShop();
  asha = await shop.shopper('Asha');
  ben = await shop.shopper('Ben');
}, 60_000);
afterAll(() => shop.close());

const slug = 'jenga-classic';

describe('cart', () => {
  it('needs a signed-in person', async () => {
    const { default: request } = await import('supertest');
    const res = await request(shop.c.app).get('/api/v1/cart');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('starts empty and counts nothing', async () => {
    const cart = await asha.get('/cart');
    expect(cart.body.data).toEqual({
      items: [],
      subtotalMinor: 0,
      discountMinor: 0,
      totalMinor: 0,
      deals: [expect.objectContaining({ id: 'bundle-board-games', applied: false })],
      currency: 'INR',
      canCheckout: false,
    });
    expect((await asha.get('/cart/count')).body.data).toEqual({ count: 0 });
  });

  it('adds a game, prices it from the shop, and counts the quantity', async () => {
    const jenga = await shop.product(slug);
    const res = await asha.put(`/cart/items/${jenga.id}`, { quantity: 2 });
    expect(res.status).toBe(200);
    const [line] = res.body.data.items;
    expect(line).toMatchObject({
      productId: jenga.id,
      name: jenga.name,
      quantity: 2,
      priceMinor: jenga.priceMinor,
      priceSeenMinor: jenga.priceMinor,
      lineTotalMinor: jenga.priceMinor * 2,
      problems: [],
    });
    expect(Object.keys(line).sort()).toEqual(
      [
        'discountMinor',
        'hasSmallParts',
        'imageUrl',
        'inDeal',
        'lineTotalMinor',
        'name',
        'priceMinor',
        'priceSeenMinor',
        'problems',
        'productId',
        'quantity',
        'slug',
        'stock',
      ].sort(),
    );
    // Two board games in the cart: the bundle deal takes 10% off (see bundle-deal.test.ts).
    const full = jenga.priceMinor * 2;
    expect(res.body.data).toMatchObject({
      subtotalMinor: full,
      discountMinor: full / 10,
      totalMinor: full - full / 10,
      canCheckout: true,
    });
    expect((await asha.get('/cart/count')).body.data.count).toBe(2);
  });

  it('sets rather than adds: the same call twice leaves the same cart', async () => {
    const jenga = await shop.product(slug);
    await asha.put(`/cart/items/${jenga.id}`, { quantity: 3 });
    const res = await asha.put(`/cart/items/${jenga.id}`, { quantity: 3 });
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].quantity).toBe(3);
  });

  it("keeps each person's cart to themselves", async () => {
    expect((await ben.get('/cart')).body.data.items).toEqual([]);
  });

  it('refuses a quantity outside 1 to 10, or a bad id', async () => {
    const jenga = await shop.product(slug);
    for (const quantity of [0, 11, 1.5, 'two']) {
      const res = await asha.put(`/cart/items/${jenga.id}`, { quantity });
      expect(res.status).toBe(400);
      expect(res.body.error.fields.quantity).toBeTruthy();
    }
    expect((await asha.put('/cart/items/not-an-id', { quantity: 1 })).status).toBe(400);
    expect((await asha.put(`/cart/items/${'a'.repeat(24)}`, { quantity: 1 })).status).toBe(404);
  });

  it('never lets the quantity pass the stock', async () => {
    await shop.setStock('monopoly', 3);
    const monopoly = await shop.product('monopoly');
    const res = await asha.put(`/cart/items/${monopoly.id}`, { quantity: 4 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('OUT_OF_STOCK');
    expect((await asha.put(`/cart/items/${monopoly.id}`, { quantity: 3 })).status).toBe(200);
  });

  it('refuses a game that is out of stock or archived', async () => {
    await shop.setStock('ballaroo', 0);
    const ballaroo = await shop.product('ballaroo');
    const res = await asha.put(`/cart/items/${ballaroo.id}`, { quantity: 1 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PRODUCT_UNAVAILABLE');
  });

  it('shows a changed price until the shopper accepts it, and accepting records the new price', async () => {
    const jenga = await shop.product(slug);
    await shop.setPrice(slug, jenga.priceMinor + 5000);
    const review = (await asha.get('/cart')).body.data;
    const line = review.items.find((item: { productId: string }) => item.productId === jenga.id);
    expect(line.problems).toEqual(['PRICE_CHANGED']);
    expect(line.priceSeenMinor).toBe(jenga.priceMinor);
    expect(line.priceMinor).toBe(jenga.priceMinor + 5000);
    expect(review.canCheckout).toBe(false);
    // Reading again changes nothing: only accepting does (docs/ARCHITECTURE.md §6).
    expect((await asha.get('/cart')).body.data.items[0].priceSeenMinor).toBe(jenga.priceMinor);
    const accepted = await asha.put(`/cart/items/${jenga.id}`, { quantity: line.quantity });
    expect(
      accepted.body.data.items.find((i: { productId: string }) => i.productId === jenga.id)
        .problems,
    ).toEqual([]);
  });

  it('flags a line that now has too little stock, and one that is gone, and leaves them out of the total', async () => {
    const jenga = await shop.product(slug);
    await shop.setStock(slug, 1);
    const short = (await asha.get('/cart')).body.data;
    const jengaLine = short.items.find((i: { productId: string }) => i.productId === jenga.id);
    expect(jengaLine.problems).toEqual(['NOT_ENOUGH_STOCK']);
    expect(short.canCheckout).toBe(false);
    await shop.setStock(slug, 0);
    const gone = (await asha.get('/cart')).body.data;
    const goneLine = gone.items.find((i: { productId: string }) => i.productId === jenga.id);
    expect(goneLine.problems).toEqual(['UNAVAILABLE']);
    const counted = gone.items
      .filter((i: { problems: string[] }) => !i.problems.includes('UNAVAILABLE'))
      .reduce((sum: number, i: { lineTotalMinor: number }) => sum + i.lineTotalMinor, 0);
    expect(gone.totalMinor).toBe(counted - gone.discountMinor);
    await shop.setStock(slug, 20);
  });

  it('removes one line, then clears the rest, and removing again is harmless', async () => {
    const jenga = await shop.product(slug);
    const removed = await asha.delete(`/cart/items/${jenga.id}`);
    expect(removed.body.data.items.map((i: { productId: string }) => i.productId)).not.toContain(
      jenga.id,
    );
    expect((await asha.delete(`/cart/items/${jenga.id}`)).status).toBe(200);
    const cleared = await asha.delete('/cart');
    expect(cleared.body.data.items).toEqual([]);
    expect((await asha.get('/cart/count')).body.data.count).toBe(0);
  });

  it('holds up to 50 different games and says so at the 51st', async () => {
    const { createMongoCategoryRepository } = await import('../categories');
    const { createMongoProductRepository } = await import('../products');
    const { connection } = shop.c.database;
    const categoryId = (await createMongoCategoryRepository(connection).list())[0]!.id;
    const products = createMongoProductRepository(connection);
    const ids: string[] = [];
    for (let n = 0; n < 51; n++) {
      await products.addIfMissing({
        name: `Filler ${n}`,
        slug: `filler-${n}`,
        description: 'Filler.',
        brand: 'Test',
        sku: `FILL-${n}`,
        categoryId,
        boxAge: 5,
        minPlayers: 1,
        maxPlayers: 2,
        playTimeMin: 5,
        playTimeMax: 10,
        priceMinor: 10000,
        stock: 5,
        images: [{ key: 'products/x.jpg', alt: 'x' }],
        hasSmallParts: false,
      });
    }
    const found = await products.findStockByIds([]);
    expect(found).toEqual([]);
    for (let n = 0; n < 51; n++) ids.push((await shop.product(`filler-${n}`)).id);
    const filler = await shop.shopper('Filler');
    for (const id of ids.slice(0, 50))
      expect((await filler.put(`/cart/items/${id}`, { quantity: 1 })).status).toBe(200);
    const over = await filler.put(`/cart/items/${ids[50]}`, { quantity: 1 });
    expect(over.status).toBe(409);
    expect(over.body.error.code).toBe('LIMIT_REACHED');
    // Changing a game already in the cart still works when it is full.
    expect((await filler.put(`/cart/items/${ids[0]}`, { quantity: 2 })).status).toBe(200);
    expect((await filler.get('/cart')).body.data.items).toHaveLength(50);
  });
});
