import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
let admin: Shopper;
beforeAll(async () => {
  shop = await startShop();
  admin = await shop.admin();
}, 60_000);
afterAll(() => shop.close());

/** A shopper who bought the game; delivered only when asked, by an admin, the way it happens in the shop. */
async function buyer(slug: string, { delivered = true, name = 'Asha Rao' } = {}) {
  const person = await shop.shopper(name);
  const game = await shop.product(slug);
  await person.put(`/cart/items/${game.id}`, { quantity: 1 });
  const addressId = (await person.post('/addresses', ADDRESS)).body.data.id;
  const res = await person.post('/orders', {
    addressId,
    idempotencyKey: randomUUID(),
    payment: { provider: 'fake' },
  });
  const orderId = res.body.data.order.id as string;
  if (delivered) {
    for (const status of ['packed', 'shipped', 'delivered'])
      await admin.patch(`/admin/orders/${orderId}/status`, { status });
  }
  return { person, game, orderId };
}

const totals = async (slug: string) => {
  const { body } = await shop.visitor().get(`/products/${slug}`);
  return {
    count: body.data.ratingCount as number,
    average: body.data.ratingAverage as number | null,
  };
};
const pending = async (productId: string) =>
  (
    (await admin.get('/admin/reviews?limit=100')).body.data as {
      id: string;
      productId: string;
      version: number;
    }[]
  ).find((r) => r.productId === productId)!;
const moderate = (id: string, status: string, version: number) =>
  admin.patch(`/admin/reviews/${id}`, { status, version });

describe('who may review (REV-1)', () => {
  it('refuses a shopper whose order is not delivered yet, and says canReview is false', async () => {
    const { person, game } = await buyer('jenga-classic', { delivered: false });
    expect((await person.get(`/reviews/mine/${game.id}`)).body.data).toEqual({
      canReview: false,
      review: null,
    });
    const res = await person.put(`/reviews/mine/${game.id}`, { rating: 5 });
    expect([res.status, res.body.error.code]).toEqual([409, 'REVIEW_NOT_ALLOWED']);
  });

  it('refuses a shopper who never bought it', async () => {
    const stranger = await shop.shopper();
    const game = await shop.product('jenga-classic');
    const res = await stranger.put(`/reviews/mine/${game.id}`, { rating: 5 });
    expect(res.body.error.code).toBe('REVIEW_NOT_ALLOWED');
  });

  it('needs a sign-in, and a rating from 1 to 5', async () => {
    const { person, game } = await buyer('dig-up');
    expect((await shop.visitor().put(`/reviews/mine/${game.id}`, { rating: 5 })).status).toBe(401);
    for (const rating of [0, 6, 2.5, 'five'])
      expect((await person.put(`/reviews/mine/${game.id}`, { rating })).status).toBe(400);
  });

  it('answers 404 for a game that does not exist', async () => {
    const person = await shop.shopper();
    expect((await person.get(`/reviews/mine/${'d'.repeat(24)}`)).status).toBe(404);
  });
});

describe('the review life cycle and the rating totals (REV-2, REV-3)', () => {
  it('waits for approval, then shows with the first name only and counts in the rating', async () => {
    const { person, game } = await buyer('full-plate', { name: 'Asha Rao' });
    const before = await totals('full-plate');
    const saved = await person.put(`/reviews/mine/${game.id}`, {
      rating: 4,
      title: 'Fun',
      body: 'We loved it.',
    });
    expect(saved.body.data).toEqual({
      rating: 4,
      title: 'Fun',
      body: 'We loved it.',
      status: 'pending',
    });
    expect(await totals('full-plate')).toEqual(before);
    expect((await shop.visitor().get('/products/full-plate/reviews')).body.data).toEqual([]);

    const waiting = await pending(game.id);
    const done = await moderate(waiting.id, 'published', waiting.version);
    expect(done.status).toBe(200);
    expect(await totals('full-plate')).toEqual({ count: before.count + 1, average: 4 });

    const list = await shop.visitor().get('/products/full-plate/reviews');
    expect(list.body.data).toEqual([
      {
        rating: 4,
        title: 'Fun',
        body: 'We loved it.',
        authorName: 'Asha',
        createdAt: expect.any(String),
      },
    ]);
    expect(list.body.meta).toMatchObject({ total: 1, page: 1 });
  });

  it('counts a review once however many times it is published', async () => {
    const { person, game } = await buyer('catan');
    await person.put(`/reviews/mine/${game.id}`, { rating: 5 });
    const waiting = await pending(game.id);
    const first = await moderate(waiting.id, 'published', waiting.version);
    const again = await moderate(waiting.id, 'published', first.body.data.version);
    expect(again.status).toBe(200);
    const stale = await moderate(waiting.id, 'published', waiting.version);
    expect([stale.status, stale.body.error.code]).toEqual([409, 'STALE_VERSION']);
    expect((await totals('catan')).count).toBe(1);
  });

  it('takes an edited review out of the rating until it is approved again, and keeps one per game', async () => {
    const { person, game } = await buyer('microscope');
    await person.put(`/reviews/mine/${game.id}`, { rating: 5 });
    const first = await pending(game.id);
    await moderate(first.id, 'published', first.version);
    expect((await totals('microscope')).count).toBe(1);

    const edited = await person.put(`/reviews/mine/${game.id}`, {
      rating: 2,
      body: 'Changed my mind.',
    });
    expect(edited.body.data).toMatchObject({ rating: 2, status: 'pending' });
    expect(await totals('microscope')).toEqual({ count: 0, average: null });
    expect((await shop.visitor().get('/products/microscope/reviews')).body.data).toEqual([]);

    // The admin who opened the list before the edit holds an old version and is refused.
    const stale = await moderate(first.id, 'published', first.version + 1);
    expect(stale.body.error.code).toBe('STALE_VERSION');
    const latest = await pending(game.id);
    expect(latest.id).toBe(first.id);
    await moderate(latest.id, 'published', latest.version);
    expect(await totals('microscope')).toEqual({ count: 1, average: 2 });
    expect(
      (await admin.get('/admin/reviews?status=published&limit=100')).body.data.filter(
        (r: { productId: string }) => r.productId === game.id,
      ),
    ).toHaveLength(1);
  });

  it('takes a published review out of the rating when it is deleted or rejected', async () => {
    const one = await buyer('hydraulic-crane');
    const two = await buyer('hydraulic-crane');
    for (const [person, game, rating] of [
      [one.person, one.game, 5],
      [two.person, two.game, 3],
    ] as const) {
      await person.put(`/reviews/mine/${game.id}`, { rating });
    }
    for (const r of (await admin.get('/admin/reviews?limit=100')).body.data.filter(
      (x: { productId: string }) => x.productId === one.game.id,
    ))
      await moderate(r.id, 'published', r.version);
    expect(await totals('hydraulic-crane')).toEqual({ count: 2, average: 4 });

    expect((await one.person.delete(`/reviews/mine/${one.game.id}`)).body.data).toEqual({
      outcome: 'deleted',
    });
    expect(await totals('hydraulic-crane')).toEqual({ count: 1, average: 3 });
    expect((await one.person.delete(`/reviews/mine/${one.game.id}`)).status).toBe(404);

    const left = (await admin.get('/admin/reviews?status=published&limit=100')).body.data.find(
      (r: { productId: string }) => r.productId === one.game.id,
    );
    const rejected = await moderate(left.id, 'rejected', left.version);
    expect(rejected.body.data.status).toBe('rejected');
    expect(await totals('hydraulic-crane')).toEqual({ count: 0, average: null });
  });

  it('keeps a rejected review out of the public list and shows its status to the writer', async () => {
    const { person, game } = await buyer('fruit-puzzles');
    await person.put(`/reviews/mine/${game.id}`, { rating: 1, body: 'Rude words' });
    const waiting = await pending(game.id);
    await moderate(waiting.id, 'rejected', waiting.version);
    expect((await shop.visitor().get('/products/fruit-puzzles/reviews')).body.data).toEqual([]);
    expect((await person.get(`/reviews/mine/${game.id}`)).body.data.review.status).toBe('rejected');
  });

  it('lists waiting reviews oldest first, with the game name', async () => {
    const a = await buyer('monopoly');
    const b = await buyer('ballaroo');
    await a.person.put(`/reviews/mine/${a.game.id}`, { rating: 3 });
    await b.person.put(`/reviews/mine/${b.game.id}`, { rating: 3 });
    const res = await admin.get('/admin/reviews');
    const ids = res.body.data.map((r: { productId: string }) => r.productId);
    expect(ids.indexOf(a.game.id)).toBeLessThan(ids.indexOf(b.game.id));
    expect(
      res.body.data.find((r: { productId: string }) => r.productId === a.game.id).productName,
    ).toBe(a.game.name);
  });

  it('refuses a review for a game that has been archived', async () => {
    const { person, game } = await buyer('lego-comic-and-game-store');
    await admin.delete(`/admin/products/${game.id}`);
    const res = await person.put(`/reviews/mine/${game.id}`, { rating: 4 });
    expect([res.status, res.body.error.code]).toEqual([409, 'PRODUCT_UNAVAILABLE']);
  });
});
