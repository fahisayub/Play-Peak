import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
let off: Shop;
let admin: Shopper;
beforeAll(async () => {
  [shop, off] = await Promise.all([startShop({ AI_PROVIDERS: 'fake' }), startShop()]);
  admin = await shop.admin();
}, 90_000);
afterAll(async () => {
  await shop.close();
  await off.close();
});

/** A shopper whose order was delivered and who wrote a published review, the way it happens in the shop. */
async function publishedReview(slug: string, body: string) {
  const person = await shop.shopper('Asha Rao');
  const game = await shop.product(slug);
  await person.put(`/cart/items/${game.id}`, { quantity: 1 });
  const addressId = (await person.post('/addresses', ADDRESS)).body.data.id;
  const res = await person.placeOrder({
    addressId,
    idempotencyKey: randomUUID(),
    payment: { provider: 'fake' },
  });
  for (const status of ['packed', 'shipped', 'delivered'])
    await admin.patch(`/admin/orders/${res.body.data.order.id}/status`, { status });
  await person.put(`/reviews/mine/${game.id}`, { rating: 5, body });
  const waiting = (await admin.get('/admin/reviews?limit=100')).body.data.find(
    (r: { productId: string; body: string }) => r.productId === game.id && r.body === body,
  );
  await admin.patch(`/admin/reviews/${waiting.id}`, {
    status: 'published',
    version: waiting.version,
  });
  return { reviewId: waiting.id as string, version: waiting.version as number, game };
}

const summaryOf = async (slug: string) =>
  (await shop.visitor().get(`/products/${slug}/review-summary`)).body.data;

async function waitFor<T>(read: () => Promise<T | null>, what: string): Promise<T> {
  for (let i = 0; i < 50; i++) {
    const value = await read();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Never saw: ${what}`);
}

describe('the summary on the product page, end to end (SUM-1 to SUM-6)', () => {
  it('has nothing for a game without reviews, and 404 for an unknown game', async () => {
    expect((await shop.visitor().get('/products/dig-up/review-summary')).body).toEqual({
      data: null,
    });
    expect((await shop.visitor().get('/products/no-such-game/review-summary')).status).toBe(404);
  });

  it('appears after the third published review, with our own wording, and goes at once when one is rejected', async () => {
    const first = await publishedReview('ballaroo', 'Great fun for the whole family.');
    await publishedReview('ballaroo', 'The pieces feel solid and sturdy.');
    expect(await summaryOf('ballaroo')).toBeNull();
    const third = await publishedReview('ballaroo', 'My kids ask to play it every day.');
    // The first page view finds the summary missing and starts the rebuild; the next one finds it written.
    const view = await waitFor(() => summaryOf('ballaroo'), 'the summary');
    expect(view).toMatchObject({ reviewCount: 3 });
    expect(view.tags[0]).toEqual({
      aspect: 'fun',
      value: 'high',
      label: 'Fun: high',
      tone: 'good',
    });
    expect(Object.keys(view).sort()).toEqual(['reviewCount', 'tags', 'text', 'updatedAt']);

    await admin.patch(`/admin/reviews/${first.reviewId}`, {
      status: 'rejected',
      version: first.version + 1,
    });
    expect(await summaryOf('ballaroo')).toBeNull();
    expect(third.game.id).toBe(first.game.id);
  });
});

describe('admin controls (SUM-11)', () => {
  it('lets the team in and nobody else', async () => {
    const [shopper, manager] = [await shop.shopper(), await shop.manager()];
    expect((await shop.visitor().get('/admin/review-summaries')).status).toBe(401);
    expect((await shopper.get('/admin/review-summaries')).status).toBe(403);
    expect(
      (await shopper.patch(`/admin/review-summaries/${'a'.repeat(24)}`, { hidden: true })).status,
    ).toBe(403);
    expect(
      (await shopper.post(`/admin/review-summaries/${'a'.repeat(24)}/regenerate`)).status,
    ).toBe(403);
    const listed = await manager.get('/admin/review-summaries');
    expect(listed.status).toBe(200);
    expect(listed.body.data).toMatchObject({ enabled: true });
  });

  it('hides, shows and regenerates, and refuses a bad body', async () => {
    const game = await shop.product('catan');
    for (const body of ['one', 'two', 'three'].map((word) => `${word} voice about this game`))
      await publishedReview('catan', body);
    const regenerated = await admin.post(`/admin/review-summaries/${game.id}/regenerate`);
    expect(regenerated.body.data).toMatchObject({
      outcome: 'ready',
      item: { productName: game.name, stillValid: true },
    });
    expect(
      (await admin.patch(`/admin/review-summaries/${game.id}`, { hidden: 'yes' })).status,
    ).toBe(400);
    const hidden = await admin.patch(`/admin/review-summaries/${game.id}`, { hidden: true });
    expect(hidden.body.data).toMatchObject({ hidden: true });
    expect(await summaryOf('catan')).toBeNull();
    await admin.patch(`/admin/review-summaries/${game.id}`, { hidden: false });
    expect(await summaryOf('catan')).not.toBeNull();
  });

  it('says plainly that summaries are off when no AI service is set up', async () => {
    const boss = await off.admin();
    const game = await off.product('catan');
    expect((await boss.get('/admin/review-summaries')).body.data).toEqual({
      enabled: false,
      items: [],
    });
    const res = await boss.post(`/admin/review-summaries/${game.id}/regenerate`);
    expect([res.status, res.body.error.code]).toEqual([503, 'SUMMARY_UNAVAILABLE']);
    expect((await off.visitor().get('/products/catan/review-summary')).body).toEqual({
      data: null,
    });
  });
});
