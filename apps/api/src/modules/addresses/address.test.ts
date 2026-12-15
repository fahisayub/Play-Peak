import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADDRESS, startShop, type Shop, type Shopper } from '../../../test/shop-fixture';

let shop: Shop;
let asha: Shopper;
let ben: Shopper;

beforeAll(async () => {
  shop = await startShop();
  asha = await shop.shopper('Asha');
  ben = await shop.shopper('Ben');
}, 60_000);
afterAll(() => shop.close());

describe('addresses', () => {
  it('needs a signed-in person', async () => {
    const { default: request } = await import('supertest');
    expect((await request(shop.c.app).get('/api/v1/addresses')).status).toBe(401);
  });

  it('adds an address, storing the phone with the country code and trimming the text', async () => {
    const created = await asha.post('/addresses', { ...ADDRESS, name: '  Asha Rao  ' });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      ...ADDRESS,
      name: 'Asha Rao',
      phone: '+919876543210',
      country: 'IN',
    });
    expect((await asha.get('/addresses')).body.data).toHaveLength(1);
  });

  it('checks every field and says which one is wrong', async () => {
    const cases: [object, string][] = [
      [{ ...ADDRESS, phone: '12345' }, 'phone'],
      [{ ...ADDRESS, phone: '5876543210' }, 'phone'],
      [{ ...ADDRESS, pin: '12345' }, 'pin'],
      [{ ...ADDRESS, pin: '012345' }, 'pin'],
      [{ ...ADDRESS, state: 'Atlantis' }, 'state'],
      [{ ...ADDRESS, name: '   ' }, 'name'],
      [{ ...ADDRESS, line: '' }, 'line'],
      [{ ...ADDRESS, city: 'x'.repeat(61) }, 'city'],
    ];
    for (const [body, field] of cases) {
      const res = await asha.post('/addresses', body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.body.error.fields[field]).toBeTruthy();
    }
  });

  it('keeps an address to its owner: another person gets 404 to read, change or delete it', async () => {
    const [mine] = (await asha.get('/addresses')).body.data;
    expect((await ben.get('/addresses')).body.data).toEqual([]);
    expect((await ben.patch(`/addresses/${mine.id}`, { city: 'Delhi' })).status).toBe(404);
    expect((await ben.delete(`/addresses/${mine.id}`)).status).toBe(404);
    expect((await asha.get('/addresses')).body.data[0].city).toBe('Pune');
  });

  it('changes some fields and leaves the rest, and checks the changed ones', async () => {
    const [mine] = (await asha.get('/addresses')).body.data;
    const res = await asha.patch(`/addresses/${mine.id}`, { city: 'Mumbai', pin: '400001' });
    expect(res.body.data).toMatchObject({ city: 'Mumbai', pin: '400001', line: ADDRESS.line });
    expect((await asha.patch(`/addresses/${mine.id}`, { pin: 'abc' })).status).toBe(400);
    expect((await asha.patch('/addresses/not-an-id', { city: 'X' })).status).toBe(400);
  });

  it('holds up to 10 and says so at the 11th, and deleting makes room', async () => {
    for (let n = 1; n < 10; n++) expect((await asha.post('/addresses', ADDRESS)).status).toBe(201);
    const over = await asha.post('/addresses', ADDRESS);
    expect(over.status).toBe(409);
    expect(over.body.error.code).toBe('LIMIT_REACHED');
    const [first] = (await asha.get('/addresses')).body.data;
    expect((await asha.delete(`/addresses/${first.id}`)).body.data).toEqual({ outcome: 'deleted' });
    expect((await asha.post('/addresses', ADDRESS)).status).toBe(201);
    expect((await asha.delete(`/addresses/${first.id}`)).status).toBe(404);
  });

  it('ignores a user id sent in the body', async () => {
    const created = await ben.post('/addresses', { ...ADDRESS, userId: asha.id });
    expect(created.status).toBe(201);
    expect((await ben.get('/addresses')).body.data).toHaveLength(1);
  });
});
