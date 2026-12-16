import { describe, expect, it } from 'vitest';
import {
  EMPTY_VALUES,
  rupeesFromMinor,
  stageNameFor,
  toBody,
  type ProductValues,
} from './product-form-values';

const picture = { key: 'products/a.jpg', url: 'blob:x', alt: '' };
const complete: ProductValues = {
  ...EMPTY_VALUES,
  name: 'River Race',
  brand: 'Waterworks',
  sku: 'RR-1',
  categoryId: 'a'.repeat(24),
  description: 'A race down the river.',
  boxAge: '6',
  minPlayers: '2',
  maxPlayers: '4',
  playTimeMin: '15',
  playTimeMax: '30',
  priceRupees: '499.50',
  stock: '12',
};

describe('product form values', () => {
  it('turns rupees into exact paise and describes a new picture with the name', () => {
    const { body, errors } = toBody(complete, [picture]);
    expect(errors).toEqual({});
    expect(body?.priceMinor).toBe(49950);
    expect(body?.images).toEqual([{ key: 'products/a.jpg', alt: 'River Race' }]);
  });

  it('shows rupees without .00 for whole amounts', () => {
    expect(rupeesFromMinor(50000)).toBe('500');
    expect(rupeesFromMinor(49950)).toBe('499.50');
  });

  it('names each empty required field instead of reading it as zero', () => {
    const { body, errors } = toBody(EMPTY_VALUES, []);
    expect(body).toBeNull();
    expect(Object.keys(errors)).toEqual(
      expect.arrayContaining([
        'name',
        'brand',
        'sku',
        'categoryId',
        'priceRupees',
        'stock',
        'images',
      ]),
    );
  });

  it('refuses fewest players above the most', () => {
    const { errors } = toBody({ ...complete, minPlayers: '5', maxPlayers: '2' }, [picture]);
    expect(errors.maxPlayers).toBeTruthy();
  });

  it('refuses a price of zero and a negative stock', () => {
    const { errors } = toBody({ ...complete, priceRupees: '0', stock: '-1' }, [picture]);
    expect([errors.priceRupees, errors.stock].every(Boolean)).toBe(true);
  });

  it('shows the stage an age files under', () => {
    expect(stageNameFor('6')).toBe('Ridge');
    expect(stageNameFor('3')).toBe('Base Camp');
    expect(stageNameFor('')).toBeNull();
    expect(stageNameFor('40')).toBeNull();
  });
});
