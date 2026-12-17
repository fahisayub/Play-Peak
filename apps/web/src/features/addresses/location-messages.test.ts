import { describe, expect, it } from 'vitest';
import { FAILURE_MESSAGE, foundMessage } from './location-messages';

describe('foundMessage', () => {
  it('says what was filled and asks the person to check it', () => {
    expect(foundMessage({ city: 'Bengaluru', state: 'Karnataka', pin: '560001' })).toBe(
      'Filled in Bengaluru, Karnataka 560001. Please check them before saving.',
    );
  });

  it('names the part the map could not find', () => {
    expect(foundMessage({ city: 'Kochi', state: 'Kerala', pin: null })).toBe(
      'Filled in Kochi, Kerala. We could not find the PIN code. Please type it.',
    );
  });

  it('names every missing part when there are several', () => {
    expect(foundMessage({ city: null, state: null, pin: '560001' })).toBe(
      'Filled in 560001. We could not find the city or the state. Please type them.',
    );
  });
});

describe('FAILURE_MESSAGE', () => {
  it('always leaves the person a way forward', () => {
    for (const text of Object.values(FAILURE_MESSAGE))
      expect(text).toMatch(/type your city|type your city and PIN/);
  });
});
