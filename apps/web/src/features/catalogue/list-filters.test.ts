import { describe, expect, it } from 'vitest';
import { filterChips } from './list-chips';
import {
  parseFilters,
  playersChange,
  playersChoice,
  toAddressQuery,
  toApiQuery,
  withChange,
} from './list-filters';

describe('parseFilters', () => {
  it('reads valid values', () => {
    expect(
      parseFilters({
        q: ' river ',
        age: '8',
        playersMin: '3',
        playersMax: '4',
        category: 'puzzles',
        priceMin: '200',
        priceMax: '1500',
        page: '2',
      }),
    ).toEqual({
      q: 'river',
      age: 8,
      playersMin: 3,
      playersMax: 4,
      category: 'puzzles',
      priceMin: 200,
      priceMax: 1500,
      page: 2,
    });
  });

  it('ignores what is not valid, as if it was not there', () => {
    expect(
      parseFilters({
        age: '6',
        playersMin: '7',
        playersMax: '9',
        priceMin: '-5',
        priceMax: 'abc',
        page: '0',
        category: 'Bad Slug!',
        q: '   ',
      }),
    ).toEqual({ page: 1 });
    expect(parseFilters({ age: ['5', '8'], page: '99999' })).toEqual({ age: 5, page: 1 });
  });

  it('accepts only the four players choices', () => {
    expect(parseFilters({ playersMin: '1', playersMax: '1' })).toMatchObject({
      playersMin: 1,
      playersMax: 1,
    });
    expect(parseFilters({ playersMin: '2', playersMax: '2' })).toMatchObject({
      playersMin: 2,
      playersMax: 2,
    });
    expect(parseFilters({ playersMin: '5' })).toEqual({ page: 1, playersMin: 5 });
    expect(parseFilters({ playersMin: '2', playersMax: '3' })).toEqual({ page: 1 });
    expect(parseFilters({ playersMin: '5', playersMax: '6' })).toEqual({ page: 1 });
  });

  it('cuts a search at 80 characters', () => {
    expect(parseFilters({ q: 'a'.repeat(120) }).q).toHaveLength(80);
  });
});

describe('addresses', () => {
  const filters = parseFilters({
    age: '5',
    playersMin: '2',
    playersMax: '2',
    priceMax: '999',
    page: '3',
  });

  it('keeps a fixed order and leaves out page 1', () => {
    expect(toAddressQuery(filters)).toBe('age=5&playersMin=2&playersMax=2&priceMax=999&page=3');
    expect(toAddressQuery({ ...filters, page: 1 })).toBe(
      'age=5&playersMin=2&playersMax=2&priceMax=999',
    );
    expect(toAddressQuery({ page: 1 })).toBe('');
  });

  it('sends prices to the API in paise', () => {
    expect(toApiQuery({ ...filters, page: 1 }, 4)).toBe(
      'age=5&playersMin=2&playersMax=2&priceMax=99900&pageSize=4',
    );
  });

  it('goes back to page 1 when a filter changes, and drops a filter set to undefined', () => {
    const next = withChange(filters, { age: undefined, q: 'cat' });
    expect(next).toEqual({ q: 'cat', playersMin: 2, playersMax: 2, priceMax: 999, page: 1 });
    expect(withChange(filters, { page: 2 }).page).toBe(2);
  });
});

describe('players choices', () => {
  it('finds the matching choice and builds the change for it', () => {
    expect(playersChoice({ page: 1, playersMin: 3, playersMax: 4 })?.key).toBe('3-4');
    expect(playersChoice({ page: 1, playersMin: 5 })?.key).toBe('5+');
    expect(playersChoice({ page: 1 })).toBeUndefined();
    expect(playersChange(playersChoice({ page: 1, playersMin: 5 }))).toEqual({
      playersMin: 5,
      playersMax: undefined,
    });
    expect(playersChange(undefined)).toEqual({ playersMin: undefined, playersMax: undefined });
  });
});

describe('filter chips', () => {
  const names = new Map([['puzzles', 'Puzzles']]);

  it('has one chip per filter and each knows what is left when it is removed', () => {
    const filters = parseFilters({
      q: 'cat',
      age: '8',
      playersMin: '5',
      category: 'puzzles',
      priceMin: '500',
      priceMax: '1000',
    });
    const chips = filterChips(filters, names, false);
    expect(chips.map((chip) => chip.label)).toEqual([
      '“cat”',
      'Ridge 8+',
      '5 or more players',
      'Puzzles',
      '₹500 to ₹1,000',
    ]);
    expect(chips[1]!.without.age).toBeUndefined();
    expect(chips[1]!.without.q).toBe('cat');
  });

  it('leaves the category out on a category page and words one-ended prices', () => {
    expect(filterChips({ page: 1, category: 'puzzles' }, names, true)).toEqual([]);
    expect(filterChips({ page: 1, priceMin: 300 }, names, false)[0]!.label).toBe('From ₹300');
    expect(filterChips({ page: 1, priceMax: 300 }, names, false)[0]!.label).toBe('Up to ₹300');
  });
});
