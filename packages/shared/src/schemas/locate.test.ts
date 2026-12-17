import { describe, expect, it } from 'vitest';
import { isInIndiaBox, locateAddressBody } from './locate';

describe('locateAddressBody', () => {
  it('rounds to 4 decimals, about 11 metres', () => {
    expect(locateAddressBody.parse({ lat: 12.979712345, lng: 77.590798765 })).toEqual({
      lat: 12.9797,
      lng: 77.5908,
    });
  });

  it('refuses text, missing values and impossible places', () => {
    for (const body of [
      {},
      { lat: '12.9', lng: 77.5 },
      { lat: 12.9 },
      { lat: 91, lng: 0 },
      { lat: 0, lng: -181 },
      { lat: Number.NaN, lng: 1 },
      { lat: null, lng: 1 },
    ]) {
      expect(locateAddressBody.safeParse(body).success, JSON.stringify(body)).toBe(false);
    }
  });

  it('drops anything else sent with it', () => {
    expect(locateAddressBody.parse({ lat: 12.9, lng: 77.5, accuracy: 5 })).toEqual({
      lat: 12.9,
      lng: 77.5,
    });
  });
});

describe('isInIndiaBox', () => {
  it('holds India and not London or the open ocean', () => {
    expect(isInIndiaBox({ lat: 12.9797, lng: 77.5907 })).toBe(true);
    expect(isInIndiaBox({ lat: 51.5, lng: -0.12 })).toBe(false);
    expect(isInIndiaBox({ lat: 0, lng: 0 })).toBe(false);
  });
});
