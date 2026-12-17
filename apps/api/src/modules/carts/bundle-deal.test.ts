import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
beforeAll(async () => {
  shop = await startShop();
}, 60_000);
afterAll(() => shop.close());

/** A shopper with these games in the cart, one of each unless a quantity is given. */
async function shopperWith(...games: (string | [string, number])[]) {
  const buyer = await shop.shopper();
  for (const game of games) {
    const [slug, quantity] = Array.isArray(game) ? game : ([game, 1] as const);
    await buyer.put(`/cart/items/${(await shop.product(slug)).id}`, { quantity });
  }
  return buyer;
}

const cartOf = async (buyer: Shopper) => (await buyer.get('/cart')).body.data;
const addressOf = async (buyer: Shopper) =>
  (await buyer.post('/addresses', ADDRESS)).body.data.id as string;

describe('bundle deal in the cart (BUN-1 to BUN-4)', () => {
  it('gives nothing for one board game', async () => {
    const cart = await cartOf(await shopperWith('monopoly'));
    expect(cart).toMatchObject({ discountMinor: 0, totalMinor: 129_900, subtotalMinor: 129_900 });
    expect(cart.deals[0]).toMatchObject({ applied: false, eligibleUnits: 1, minUnits: 2 });
  });

  it('takes 10% off two different board games and shares it to the lines exactly', async () => {
    const cart = await cartOf(await shopperWith('monopoly', 'dig-up'));
    expect(cart).toMatchObject({
      subtotalMinor: 179_800,
      discountMinor: 17_980,
      totalMinor: 161_820,
    });
    expect(cart.deals[0]).toMatchObject({ applied: true, savedMinor: 17_980, eligibleUnits: 2 });
    const shares = cart.items.map((line: { discountMinor: number }) => line.discountMinor);
    expect(shares.reduce((sum: number, share: number) => sum + share, 0)).toBe(17_980);
    expect(cart.items[0].lineTotalMinor).toBe(cart.items[0].priceMinor * cart.items[0].quantity);
  });

  it('counts units, so two copies of one board game qualify', async () => {
    const cart = await cartOf(await shopperWith(['dig-up', 2]));
    expect(cart).toMatchObject({ discountMinor: 9_980, totalMinor: 89_820 });
  });

  it('leaves other products at full price', async () => {
    const puzzle = await shopperWith('monopoly', 'dig-up', 'hydraulic-crane');
    const crane = await shop.product('hydraulic-crane');
    const cart = await cartOf(puzzle);
    expect(cart.subtotalMinor).toBe(179_800 + crane.priceMinor);
    expect(cart.discountMinor).toBe(17_980);
    const line = cart.items.find((item: { productId: string }) => item.productId === crane.id);
    expect(line.discountMinor).toBe(0);
  });

  it('does not count a board game that cannot be bought, in the units or the total', async () => {
    const buyer = await shopperWith('catan', 'dig-up');
    await shop.setStock('catan', 0);
    const cart = await cartOf(buyer);
    await shop.setStock('catan', 3);
    expect(cart.deals[0]).toMatchObject({ applied: false, eligibleUnits: 1 });
    expect(cart).toMatchObject({ discountMinor: 0, totalMinor: 49_900 });
  });
});

describe('what to add (BUN-6, Q69)', () => {
  it('offers up to three games that suit the same children, nearest in price first', async () => {
    const res = await (await shopperWith('dig-up')).get('/cart/suggestions');
    expect(res.status).toBe(200);
    const { forName, items } = res.body.data;
    expect(forName).toBe((await shop.product('dig-up')).name);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({
      slug: 'elemental-blast',
      match: 'age_and_players',
      savingMinor: 10_980,
    });
    expect(items.map((item: { slug: string }) => item.slug)).not.toContain('dig-up');
    expect(items.map((item: { slug: string }) => item.slug)).not.toContain('catan');
  });

  it('says honestly when a game matches on players only', async () => {
    const { items } = (await (await shopperWith('catan')).get('/cart/suggestions')).body.data;
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) expect(item.match).toBe('players');
  });

  it('never offers a game that is sold out or already in the cart', async () => {
    await shop.setStock('elemental-blast', 0);
    const buyer = await shopperWith('dig-up');
    const slugs = (await buyer.get('/cart/suggestions')).body.data.items.map(
      (item: { slug: string }) => item.slug,
    );
    await shop.setStock('elemental-blast', 22);
    expect(slugs).not.toContain('elemental-blast');
    await buyer.put(`/cart/items/${(await shop.product('jenga-classic')).id}`, { quantity: 1 });
    expect((await buyer.get('/cart/suggestions')).body.data).toEqual({ forName: null, items: [] });
  });

  it('offers nothing with no board game, with two or more, or for a visitor', async () => {
    const empty = await shop.shopper();
    expect((await empty.get('/cart/suggestions')).body.data.items).toEqual([]);
    const two = await shopperWith('dig-up', 'monopoly');
    expect((await two.get('/cart/suggestions')).body.data.items).toEqual([]);
    const twice = await shopperWith(['dig-up', 2]);
    expect((await twice.get('/cart/suggestions')).body.data.items).toEqual([]);
    expect((await shop.visitor().get('/cart/suggestions')).status).toBe(401);
  });
});

describe('what is charged is what was shown (BUN-11 to BUN-13)', () => {
  it('charges the discounted total and keeps the deal on the payment and the order', async () => {
    const buyer = await shopperWith('monopoly', 'dig-up');
    const res = await buyer.placeOrder({
      addressId: await addressOf(buyer),
      idempotencyKey: randomUUID(),
      payment: { provider: 'fake' },
    });
    expect(res.status).toBe(201);
    const { order } = res.body.data;
    expect(order).toMatchObject({
      subtotalMinor: 179_800,
      discountMinor: 17_980,
      totalMinor: 161_820,
      deals: [
        { id: 'bundle-board-games', label: 'Bundle deal', percentOff: 10, amountMinor: 17_980 },
      ],
    });
    const lines = order.items as { discountMinor: number; lineTotalMinor: number }[];
    expect(lines.reduce((sum, line) => sum + line.discountMinor, 0)).toBe(17_980);
    const payment = await shop.c.database.connection
      .collection('payments')
      .findOne({ userId: new Types.ObjectId(buyer.id) });
    expect(payment).toMatchObject({
      amountMinor: 161_820,
      subtotalMinor: 179_800,
      discountMinor: 17_980,
    });
  });

  it('refuses a payment when the total moved, and creates nothing', async () => {
    const buyer = await shopperWith('monopoly', 'dig-up');
    const addressId = await addressOf(buyer);
    const orders = shop.c.database.connection.collection('orders');
    const before = await orders.countDocuments();
    const res = await buyer.placeOrder({
      addressId,
      expectedTotalMinor: 179_800, // the total without the deal
      idempotencyKey: randomUUID(),
      payment: { provider: 'fake' },
    });
    expect([res.status, res.body.error.code]).toEqual([409, 'CART_CHANGED']);
    expect(res.body.error.message).toBe('Your total changed. Please review your cart.');
    expect(await orders.countDocuments()).toBe(before);
    expect(
      await shop.c.database.connection
        .collection('payments')
        .countDocuments({ userId: new Types.ObjectId(buyer.id) }),
    ).toBe(0);
  });

  it('refuses a payment that sends no total', async () => {
    const buyer = await shopperWith('dig-up');
    const res = await buyer.post('/orders', {
      addressId: await addressOf(buyer),
      idempotencyKey: randomUUID(),
      payment: { provider: 'fake' },
    });
    expect([res.status, res.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
  });

  it('keeps the order as it was when the shop later changes a price', async () => {
    const buyer = await shopperWith('monopoly', 'dig-up');
    const placed = await buyer.placeOrder({
      addressId: await addressOf(buyer),
      idempotencyKey: randomUUID(),
      payment: { provider: 'fake' },
    });
    const id = placed.body.data.order.id as string;
    await shop.setPrice('monopoly', 99_900);
    const again = (await buyer.get(`/orders/${id}`)).body.data;
    await shop.setPrice('monopoly', 129_900);
    expect(again).toMatchObject({
      subtotalMinor: 179_800,
      discountMinor: 17_980,
      totalMinor: 161_820,
    });
  });

  it('reads an order made before the deal as having no discount', async () => {
    const buyer = await shop.shopper();
    const game = await shop.product('dig-up');
    const orders = shop.c.database.connection.collection('orders');
    const { insertedId } = await orders.insertOne({
      orderNumber: 'PP-000001-OLD',
      userId: new Types.ObjectId(buyer.id),
      items: [
        {
          productId: new Types.ObjectId(game.id),
          sku: 'old',
          name: game.name,
          priceMinor: 49_900,
          quantity: 1,
        },
      ],
      totalMinor: 49_900,
      currency: 'INR',
      address: { ...ADDRESS, country: 'IN' },
      status: 'placed',
      statusHistory: [{ status: 'placed', at: new Date() }],
      paymentId: new Types.ObjectId(),
      paymentResult: { provider: 'fake', outcome: 'completed' },
      idempotencyKey: randomUUID(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const order = (await buyer.get(`/orders/${insertedId}`)).body.data;
    expect(order).toMatchObject({
      subtotalMinor: 49_900,
      discountMinor: 0,
      totalMinor: 49_900,
      deals: [],
    });
    expect(order.items[0].discountMinor).toBe(0);
  });
});
