import { describe, expect, it } from 'vitest';
import {
  BUNDLE_DEAL,
  percentOfMinor,
  priceBundleDeal,
  savingIfAdded,
  shareDiscount,
  type DealLine,
} from './bundle-deal';

const game = (productId: string, unitPriceMinor: number, quantity = 1): DealLine => ({
  productId,
  unitPriceMinor,
  quantity,
  eligible: true,
});
const puzzle = (productId: string, unitPriceMinor: number, quantity = 1): DealLine => ({
  ...game(productId, unitPriceMinor, quantity),
  eligible: false,
});

describe('percentOfMinor', () => {
  it('rounds half up once, in whole paise', () => {
    expect(percentOfMinor(100_000, 10)).toBe(10_000);
    expect(percentOfMinor(99_905, 10)).toBe(9_991); // 9990.5 rounds up
    expect(percentOfMinor(99_904, 10)).toBe(9_990);
    expect(percentOfMinor(5, 10)).toBe(1); // 0.5 rounds up
    expect(percentOfMinor(4, 10)).toBe(0);
  });
});

describe('priceBundleDeal', () => {
  it('gives nothing for an empty cart or a single board game', () => {
    expect(priceBundleDeal([]).deal).toMatchObject({ applied: false, eligibleUnits: 0 });
    const one = priceBundleDeal([game('a', 49_900)]);
    expect(one).toMatchObject({ subtotalMinor: 49_900, discountMinor: 0, totalMinor: 49_900 });
    expect(one.deal).toMatchObject({ applied: false, eligibleUnits: 1, minUnits: 2 });
  });

  it('takes 10% off two different board games', () => {
    const priced = priceBundleDeal([game('a', 49_900), game('b', 129_900)]);
    expect(priced.subtotalMinor).toBe(179_800);
    expect(priced.discountMinor).toBe(17_980);
    expect(priced.totalMinor).toBe(161_820);
    expect(priced.deal).toMatchObject({ applied: true, savedMinor: 17_980, eligibleUnits: 2 });
    expect(priced.lineDiscounts).toEqual({ a: 4_990, b: 12_990 });
  });

  it('counts units, so two copies of one game qualify', () => {
    const priced = priceBundleDeal([game('a', 59_900, 2)]);
    expect(priced.deal.applied).toBe(true);
    expect(priced.discountMinor).toBe(11_980);
    expect(priced.lineDiscounts).toEqual({ a: 11_980 });
  });

  it('takes 10% off every board game when there are three or more', () => {
    const priced = priceBundleDeal([game('a', 10_000), game('b', 20_000), game('c', 30_000)]);
    expect(priced.discountMinor).toBe(6_000);
    expect(priced.deal.eligibleUnits).toBe(3);
  });

  it('leaves other products at full price but counts them in the subtotal', () => {
    const priced = priceBundleDeal([game('a', 50_000), game('b', 50_000), puzzle('p', 40_000)]);
    expect(priced.subtotalMinor).toBe(140_000);
    expect(priced.discountMinor).toBe(10_000);
    expect(priced.totalMinor).toBe(130_000);
    expect(priced.lineDiscounts.p).toBeUndefined();
  });

  it('does not apply for one board game plus other products', () => {
    const priced = priceBundleDeal([game('a', 50_000), puzzle('p', 40_000)]);
    expect(priced.discountMinor).toBe(0);
    expect(priced.totalMinor).toBe(90_000);
  });

  it('always shares the discount back exactly, even with awkward prices', () => {
    const lines = [game('a', 49_901), game('b', 129_903), game('c', 7_777, 3)];
    const priced = priceBundleDeal(lines);
    const shared = Object.values(priced.lineDiscounts).reduce((sum, value) => sum + value, 0);
    expect(shared).toBe(priced.discountMinor);
    expect(priced.totalMinor).toBe(priced.subtotalMinor - priced.discountMinor);
  });

  it('is the same whatever order the lines come in', () => {
    const lines = [game('a', 49_901), game('b', 129_903), game('c', 7_777)];
    expect(priceBundleDeal([...lines].reverse())).toEqual(priceBundleDeal(lines));
  });

  it('describes the deal it is built from', () => {
    expect(priceBundleDeal([]).deal).toMatchObject({
      id: BUNDLE_DEAL.id,
      label: 'Bundle deal',
      percentOff: 10,
    });
  });
});

describe('shareDiscount', () => {
  it('gives the spare paise to the biggest remainders, ties to the lower id', () => {
    const lines = [game('b', 100), game('a', 100), game('c', 100)];
    // 100 paise shared three ways: 33 each, one spare paisa goes to "a".
    expect(shareDiscount(lines, 100)).toEqual({ a: 34, b: 33, c: 33 });
  });

  it('shares nothing when there is nothing to share', () => {
    expect(shareDiscount([game('a', 100)], 0)).toEqual({});
    expect(shareDiscount([], 10)).toEqual({});
  });
});

describe('savingIfAdded', () => {
  it('is 10% of the pair when the cart has one board game', () => {
    expect(savingIfAdded([game('a', 49_900)], 129_900)).toBe(17_980);
  });

  it('is 10% of the new game alone when the deal already applies', () => {
    const two = [game('a', 10_000), game('b', 10_000)];
    expect(savingIfAdded(two, 20_000)).toBe(2_000);
  });

  it('is nothing when the cart has no board game and one is added', () => {
    expect(savingIfAdded([puzzle('p', 100)], 100)).toBe(0);
  });
});
