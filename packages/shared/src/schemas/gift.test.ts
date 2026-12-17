import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createOrderBody } from './orders';

const base = () => ({
  addressId: 'b'.repeat(24),
  expectedTotalMinor: 100_000,
  idempotencyKey: randomUUID(),
  payment: { provider: 'fake' },
});

const withGift = (gift: unknown) => createOrderBody.safeParse({ ...base(), gift });

describe('gift option in an order request (GIFT-2, GIFT-3, GIFT-4)', () => {
  it('is optional: no gift means no wrap', () => {
    expect(createOrderBody.parse(base()).gift).toBeUndefined();
  });

  it('needs one of the known styles', () => {
    expect(withGift({ style: 'peak' }).success).toBe(true);
    expect(withGift({}).success).toBe(false);
    expect(withGift({ style: 'gold' }).success).toBe(false);
    expect(withGift({ style: 'kraft', message: 7 }).success).toBe(false);
  });

  it('takes a message of up to 150 characters as people see them and refuses 151', () => {
    expect(withGift({ style: 'kraft', message: 'a'.repeat(150) }).success).toBe(true);
    expect(withGift({ style: 'kraft', message: 'a'.repeat(151) }).success).toBe(false);
    expect(withGift({ style: 'kraft', message: '🎉'.repeat(150) }).success).toBe(true);
    expect(withGift({ style: 'kraft', message: '🎉'.repeat(151) }).success).toBe(false);
  });

  it('refuses a huge paste without counting it', () => {
    expect(withGift({ style: 'kraft', message: 'a'.repeat(5000) }).success).toBe(false);
  });

  it('tidies the message to one plain line', () => {
    const parsed = createOrderBody.parse({
      ...base(),
      gift: { style: 'party', message: '  Happy\nbirthday!  ' },
    });
    expect(parsed.gift?.message).toBe('Happy birthday!');
  });

  it('never reads a price for the wrap', () => {
    const parsed = createOrderBody.parse({
      ...base(),
      gift: { style: 'kraft', priceMinor: 1, feeMinor: 1 },
      giftWrapMinor: 1,
    });
    expect(parsed.gift).toEqual({ style: 'kraft' });
    expect('giftWrapMinor' in parsed).toBe(false);
  });
});
