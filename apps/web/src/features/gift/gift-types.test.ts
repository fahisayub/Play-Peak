import { describe, expect, it } from 'vitest';
import { NO_GIFT, giftFeeMinor, giftRequest, needsStyle } from './gift-types';

describe('what the gift step sends', () => {
  it('is nothing until the box is ticked', () => {
    expect(giftFeeMinor(NO_GIFT)).toBe(0);
    expect(giftRequest(NO_GIFT)).toBeUndefined();
    expect(
      giftRequest({ on: false, style: 'peak', message: 'kept in the form, not sent' }),
    ).toBeUndefined();
  });

  it('adds ₹49 once ticked, and wants a style', () => {
    const ticked = { ...NO_GIFT, on: true };
    expect(giftFeeMinor(ticked)).toBe(4900);
    expect(needsStyle(ticked)).toBe(true);
    expect(giftRequest(ticked)).toBeUndefined();
    expect(needsStyle({ ...ticked, style: 'kraft' })).toBe(false);
  });

  it('sends the style, and the message only when there is one', () => {
    expect(giftRequest({ on: true, style: 'party', message: '   ' })).toEqual({ style: 'party' });
    expect(giftRequest({ on: true, style: 'party', message: ' Enjoy! ' })).toEqual({
      style: 'party',
      message: 'Enjoy!',
    });
  });
});
