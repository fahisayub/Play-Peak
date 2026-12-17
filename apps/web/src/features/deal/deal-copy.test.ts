import { describe, expect, it } from 'vitest';
import {
  addedMessage,
  addButtonLabel,
  appliedHeading,
  dealRowLabel,
  productNote,
  progressText,
  tileFacts,
  type NoteCart,
} from './deal-copy';
import type { DealStatus } from './deal-types';

const deal = (over: Partial<DealStatus> = {}): DealStatus => ({
  id: 'bundle-board-games',
  label: 'Bundle deal',
  percentOff: 10,
  eligibleUnits: 0,
  minUnits: 2,
  applied: false,
  savedMinor: 0,
  ...over,
});

const line = (productId: string, name: string, priceMinor: number, inDeal = true) => ({
  productId,
  name,
  priceMinor,
  quantity: 1,
  inDeal,
});

describe('deal wording', () => {
  it('says the same thing wherever the deal is named', () => {
    expect(dealRowLabel('Bundle deal', 10)).toBe('Bundle deal (10% off board games)');
    expect(progressText(deal({ eligibleUnits: 1 }))).toBe(
      'You have 1 of 2. The 10% comes off both games automatically.',
    );
    expect(appliedHeading(deal({ eligibleUnits: 2, applied: true }))).toBe(
      'Bundle deal applied: 10% off your 2 board games.',
    );
    expect(appliedHeading(deal({ eligibleUnits: 3, applied: true }))).toBe(
      'Bundle deal applied: 10% off all 3 board games.',
    );
  });

  it('writes a tile in rupees first, with the facts the shopper chooses by', () => {
    expect(addButtonLabel(11000, 'INR')).toBe('Add, save ₹110');
    expect(tileFacts({ minAge: 8, minPlayers: 2, maxPlayers: 4 })).toBe('Ages 8+, 2 to 4 players');
    expect(tileFacts({ minAge: 5, minPlayers: 1, maxPlayers: 1 })).toBe('Ages 5+, 1 player');
  });

  it('adapts the message after Add to cart to what the cart now holds', () => {
    expect(addedMessage(undefined, 'INR')).toBe('Added to your cart.');
    expect(addedMessage(deal({ eligibleUnits: 1 }), 'INR')).toBe(
      'Added to your cart. Add one more board game to save 10%.',
    );
    expect(addedMessage(deal({ eligibleUnits: 2, applied: true, savedMinor: 12345 }), 'INR')).toBe(
      'Added to your cart. Bundle deal applied: You save ₹123.45.',
    );
    expect(addedMessage(deal({ eligibleUnits: 0 }), 'INR')).toBe('Added to your cart.');
  });
});

describe('the line under a board game price', () => {
  const generic = 'any 2 board games, 10% off. Applied automatically in your cart.';
  const product = { id: 'p2', priceMinor: 60000 };

  it('states the offer to a visitor and when the cart is empty', () => {
    expect(productNote(null, product)).toEqual({ lead: 'Bundle deal:', rest: generic });
    const empty: NoteCart = { currency: 'INR', deals: [deal()], items: [] };
    expect(productNote(empty, product).rest).toBe(generic);
  });

  it('says what buying it with the game in the cart saves', () => {
    const cart: NoteCart = {
      currency: 'INR',
      deals: [deal({ eligibleUnits: 1 })],
      items: [line('p1', 'River Race', 50000)],
    };
    expect(productNote(cart, product).rest).toBe('buy this with River Race and save ₹110 on both.');
  });

  it('asks for one more when this is the game already in the cart', () => {
    const cart: NoteCart = {
      currency: 'INR',
      deals: [deal({ eligibleUnits: 1 })],
      items: [line('p2', 'Trail Tales', 60000)],
    };
    expect(productNote(cart, product).rest).toBe(
      'add one more board game to your cart and save 10%.',
    );
  });

  it('says it is applied once it is', () => {
    const cart: NoteCart = {
      currency: 'INR',
      deals: [deal({ eligibleUnits: 2, applied: true })],
      items: [line('p1', 'River Race', 50000), line('p3', 'Other', 40000)],
    };
    expect(productNote(cart, product).rest).toBe('applied in your cart.');
  });
});
