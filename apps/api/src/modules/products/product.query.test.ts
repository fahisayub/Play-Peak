import { describe, expect, it } from 'vitest';
import {
  buildProductQuery,
  fewerPlayersQuery,
  olderChildrenQuery,
  productOrder,
} from './product.query';
import { ratingAverage } from './product.presenter';

describe('product queries', () => {
  it('always hides archived products', () => {
    expect(buildProductQuery({})).toEqual({ archived: false });
  });

  it('matches a name by a lower-case "contains" and escapes what a regular expression would read', () => {
    const query = buildProductQuery({ q: ' C++ (Fun) ' });
    expect(query.nameSearch).toEqual({ $regex: 'c\\+\\+ \\(fun\\)' });
    expect(new RegExp((query.nameSearch as { $regex: string }).$regex).test('c++ (fun) game')).toBe(
      true,
    );
  });

  it('treats an age as "this stage or younger"', () => {
    expect(buildProductQuery({ age: 8 }).minAge).toEqual({ $lte: 8 });
  });

  it('matches player ranges that overlap, with one end or both given', () => {
    expect(buildProductQuery({ playersMin: 3, playersMax: 4 })).toMatchObject({
      minPlayers: { $lte: 4 },
      maxPlayers: { $gte: 3 },
    });
    expect(buildProductQuery({ playersMin: 5 })).toMatchObject({ maxPlayers: { $gte: 5 } });
    expect(buildProductQuery({ playersMin: 5 })).not.toHaveProperty('minPlayers');
  });

  it('takes price limits in paise, either end optional', () => {
    expect(buildProductQuery({ priceMin: 50000 }).priceMinor).toEqual({ $gte: 50000 });
    expect(buildProductQuery({ priceMax: 90000 }).priceMinor).toEqual({ $lte: 90000 });
    expect(buildProductQuery({ priceMin: 1, priceMax: 2 }).priceMinor).toEqual({
      $gte: 1,
      $lte: 2,
    });
  });

  it('orders closest minimum age first with an age, otherwise newest first', () => {
    expect(productOrder({ age: 5 })).toEqual({ minAge: -1, name: 1, _id: 1 });
    expect(productOrder({})).toEqual({ createdAt: -1, _id: -1 });
  });

  it('only offers "fewer players" with both an age and a minimum number of players', () => {
    expect(fewerPlayersQuery({ age: 3 })).toBeNull();
    expect(fewerPlayersQuery({ playersMin: 5 })).toBeNull();
    expect(fewerPlayersQuery({ age: 3, playersMin: 5 })).toMatchObject({
      minAge: { $lte: 3 },
      maxPlayers: { $lt: 5 },
    });
  });

  it('only offers "older children" with an age and a players choice, and keeps other filters', () => {
    expect(olderChildrenQuery({ age: 3 })).toBeNull();
    expect(olderChildrenQuery({ age: 3, playersMin: 5, priceMax: 100000 })).toMatchObject({
      minAge: { $gt: 3 },
      maxPlayers: { $gte: 5 },
      priceMinor: { $lte: 100000 },
      archived: false,
    });
  });
});

describe('rating average', () => {
  it('is null until there is a review, then one decimal', () => {
    expect(ratingAverage(0, 0)).toBeNull();
    expect(ratingAverage(3, 13)).toBe(4.3);
    expect(ratingAverage(2, 9)).toBe(4.5);
  });
});
