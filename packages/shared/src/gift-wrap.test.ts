import { describe, expect, it } from 'vitest';
import {
  GIFT_WRAP,
  cleanMessage,
  countCharacters,
  giftStyleLabel,
  limitCharacters,
  priceGiftWrap,
} from './gift-wrap';

describe('gift wrap rules', () => {
  it('costs ₹49 in minor units, once', () => {
    expect(GIFT_WRAP.priceMinor).toBe(4900);
    expect(GIFT_WRAP.messageMaxLength).toBe(150);
  });

  it('counts characters as people see them', () => {
    expect(countCharacters('Happy birthday')).toBe(14);
    expect(countCharacters('🎉🎁')).toBe(2);
    expect(countCharacters('👨‍👩‍👧')).toBe(1);
    expect(countCharacters('é')).toBe(1);
    expect(countCharacters('')).toBe(0);
  });

  it('cuts to a number of characters without splitting an emoji', () => {
    expect(limitCharacters('abcdef', 3)).toBe('abc');
    expect(limitCharacters('🎉🎁🎈', 2)).toBe('🎉🎁');
    expect(limitCharacters('👨‍👩‍👧x', 1)).toBe('👨‍👩‍👧');
    expect(limitCharacters('hi', 10)).toBe('hi');
  });

  it('cleans a message to one tidy line of plain text', () => {
    expect(cleanMessage('  Hi\nthere\t\tAarav  ')).toBe('Hi there Aarav');
    expect(cleanMessage('a\u0007b\u0000c')).toBe('abc');
    expect(cleanMessage('<b>bold</b> <3')).toBe('<b>bold</b> <3');
    expect(cleanMessage('   ')).toBe('');
  });

  it('gives each style its name', () => {
    expect(giftStyleLabel('kraft')).toBe('Classic Kraft');
    expect(giftStyleLabel('party')).toBe('Party Pop');
    expect(giftStyleLabel('peak')).toBe('Mountain Peak');
  });

  it('copies the wrap an order keeps, and nothing when none was chosen', () => {
    expect(priceGiftWrap(undefined)).toBeNull();
    expect(priceGiftWrap(null)).toBeNull();
    expect(priceGiftWrap({ style: 'peak', message: ' Enjoy!\n' })).toEqual({
      style: 'peak',
      label: 'Mountain Peak',
      priceMinor: 4900,
      message: 'Enjoy!',
    });
    expect(priceGiftWrap({ style: 'kraft' })?.message).toBeNull();
    expect(priceGiftWrap({ style: 'kraft', message: '   ' })?.message).toBeNull();
  });
});
