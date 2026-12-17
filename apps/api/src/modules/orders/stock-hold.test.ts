import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

/** Stock is reserved for 15 minutes from the moment a shopper presses Pay (spec 007, RZP-16). */
let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());

const GAME = 'catan';
const OTHER = 'dig-up';

const products = () => shop.c.database.connection.collection('products');
const holdsOn = async (slug: string) =>
  ((await products().findOne({ slug }))?.holds ?? []) as { quantity: number; until: Date }[];
const expireHolds = () =>
  products().updateMany(
    { 'holds.0': { $exists: true } },
    { $set: { 'holds.$[].until': new Date(Date.now() - 1000) } },
  );

beforeEach(async () => {
  await products().updateMany({}, { $set: { holds: [] } });
  await shop.setStock(GAME, 1);
  await shop.setStock(OTHER, 5);
});

async function buyerWith(...slugs: string[]) {
  const buyer = await shop.shopper();
  for (const slug of slugs) {
    await buyer.put(`/cart/items/${(await shop.product(slug)).id}`, { quantity: 1 });
  }
  const addressId = (await buyer.post('/addresses', ADDRESS)).body.data.id as string;
  return { buyer, addressId };
}

type Ready = Awaited<ReturnType<typeof buyerWith>>;

const pay = ({ buyer, addressId }: Ready, simulate: 'delayed' | 'success' = 'delayed') =>
  buyer.placeOrder({
    addressId,
    idempotencyKey: randomUUID(),
    payment: { provider: 'fake', simulate },
  });

const tell = (paymentId: string, outcome: 'completed' | 'failed') =>
  shop.webhook({ eventId: randomUUID(), providerRef: `fake_${paymentId}`, outcome });

const statusOf = async (buyer: Shopper, paymentId: string) =>
  (await buyer.get(`/payments/${paymentId}`)).body.data.status as string;

describe('taking a hold', () => {
  it('lets the first shopper into the payment and tells the second before they pay anything', async () => {
    const [a, b] = [await buyerWith(GAME), await buyerWith(GAME)];
    expect((await pay(a)).status).toBe(202);
    const second = await pay(b);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('STOCK_RESERVED');
    expect(second.body.error.message).toContain('Someone else is paying for the last');
    const payments = shop.c.database.connection.collection('payments');
    const { Types } = await import('mongoose');
    expect(await payments.countDocuments({ userId: new Types.ObjectId(b.buyer.id) })).toBe(0);
  });

  it('gives one payment window to two shoppers who press Pay in the same instant, every time', async () => {
    for (let round = 0; round < 20; round++) {
      await products().updateMany({}, { $set: { holds: [] } });
      const [a, b] = await Promise.all([buyerWith(GAME), buyerWith(GAME)]);
      const results = await Promise.all([pay(a), pay(b)]);
      expect(results.map((r) => r.status).sort(), `round ${round}`).toEqual([202, 409]);
      expect(await holdsOn(GAME), `round ${round}`).toHaveLength(1);
    }
  }, 180_000);

  it('holds nothing at all when one game in the cart is taken', async () => {
    const both = await buyerWith(OTHER, GAME);
    expect((await pay(await buyerWith(GAME))).status).toBe(202);
    const refused = await pay(both);
    expect(refused.body.error.code).toBe('STOCK_RESERVED');
    expect(await holdsOn(OTHER)).toEqual([]);
  });

  it("does not count a shopper's own hold against them, and keeps them to one hold per game", async () => {
    const a = await buyerWith(GAME);
    expect((await pay(a)).status).toBe(202);
    expect((await pay(a)).status).toBe(202);
    expect(await holdsOn(GAME)).toHaveLength(1);
  });

  it('lets other units of the same game be bought at the same time', async () => {
    await shop.setStock(GAME, 2);
    expect((await pay(await buyerWith(GAME))).status).toBe(202);
    expect((await pay(await buyerWith(GAME))).status).toBe(202);
    expect(await holdsOn(GAME)).toHaveLength(2);
  });
});

describe('the end of a hold', () => {
  it('frees the game when the time is up, with no job running', async () => {
    const [a, b] = [await buyerWith(GAME), await buyerWith(GAME)];
    expect((await pay(a)).status).toBe(202);
    await expireHolds();
    expect((await pay(b)).status).toBe(202);
    expect(await holdsOn(GAME)).toHaveLength(1);
  });

  it('frees the game when the payment fails', async () => {
    const [a, b] = [await buyerWith(GAME), await buyerWith(GAME)];
    const { paymentId } = (await pay(a)).body.data;
    expect((await tell(paymentId, 'failed')).status).toBe(200);
    expect(await holdsOn(GAME)).toEqual([]);
    expect((await pay(b)).status).toBe(202);
  });

  it('turns the hold into the sale when the payment succeeds', async () => {
    const a = await buyerWith(GAME);
    const { paymentId } = (await pay(a)).body.data;
    expect((await tell(paymentId, 'completed')).status).toBe(200);
    expect(await statusOf(a.buyer, paymentId)).toBe('completed');
    expect((await shop.product(GAME)).stock).toBe(0);
    expect(await holdsOn(GAME)).toEqual([]);
  });

  it('leaves no hold behind after a payment that succeeds at once', async () => {
    expect((await pay(await buyerWith(GAME), 'success')).status).toBe(201);
    expect(await holdsOn(GAME)).toEqual([]);
  });
});

describe('a payment confirmed late', () => {
  it('still becomes an order when nobody else took the game', async () => {
    const a = await buyerWith(GAME);
    const { paymentId } = (await pay(a)).body.data;
    await expireHolds();
    expect((await tell(paymentId, 'completed')).status).toBe(200);
    expect(await statusOf(a.buyer, paymentId)).toBe('completed');
  });

  it('is refunded when someone else is paying for the game by then, and they keep it', async () => {
    const [a, b] = [await buyerWith(GAME), await buyerWith(GAME)];
    const late = (await pay(a)).body.data.paymentId as string;
    await expireHolds();
    const current = (await pay(b)).body.data.paymentId as string;
    expect((await tell(late, 'completed')).status).toBe(200);
    expect(await statusOf(a.buyer, late)).toBe('refunded');
    expect((await tell(current, 'completed')).status).toBe(200);
    expect(await statusOf(b.buyer, current)).toBe('completed');
    expect((await shop.product(GAME)).stock).toBe(0);
  });

  it('is refunded when an admin lowered the stock under the hold, and the hold is let go', async () => {
    const a = await buyerWith(GAME);
    const { paymentId } = (await pay(a)).body.data;
    await shop.setStock(GAME, 0);
    expect((await tell(paymentId, 'completed')).status).toBe(200);
    expect(await statusOf(a.buyer, paymentId)).toBe('refunded');
    expect(await holdsOn(GAME)).toEqual([]);
  });
});

describe('what shoppers see while a game is held', () => {
  it('shows the game as unavailable on the product page, and available again afterwards', async () => {
    expect((await pay(await buyerWith(GAME))).status).toBe(202);
    const visitor = shop.visitor();
    expect((await visitor.get(`/products/${GAME}`)).body.data).toMatchObject({
      inStock: false,
      stock: 0,
    });
    await expireHolds();
    expect((await visitor.get(`/products/${GAME}`)).body.data).toMatchObject({
      inStock: true,
      stock: 1,
    });
  });

  it("marks the line in another shopper's cart, and not in the holder's own", async () => {
    const [a, b] = [await buyerWith(GAME), await buyerWith(GAME)];
    expect((await pay(a)).status).toBe(202);
    expect((await b.buyer.get('/cart')).body.data).toMatchObject({
      canCheckout: false,
      items: [{ stock: 0, problems: ['RESERVED'] }],
    });
    expect((await a.buyer.get('/cart')).body.data).toMatchObject({
      canCheckout: true,
      items: [{ stock: 1, problems: [] }],
    });
  });

  it('will not put a held game into a cart', async () => {
    expect((await pay(await buyerWith(GAME))).status).toBe(202);
    const c = await shop.shopper();
    const res = await c.put(`/cart/items/${(await shop.product(GAME)).id}`, { quantity: 1 });
    expect([res.status, res.body.error.code]).toEqual([409, 'STOCK_RESERVED']);
  });

  it('says how many are free when only some are held', async () => {
    await shop.setStock(GAME, 3);
    expect((await pay(await buyerWith(GAME))).status).toBe(202);
    const c = await shop.shopper();
    const res = await c.put(`/cart/items/${(await shop.product(GAME)).id}`, { quantity: 3 });
    expect(res.body.error.code).toBe('STOCK_RESERVED');
    expect(res.body.error.message).toContain('2 are free right now');
  });
});
