import { describe, expect, it } from 'vitest';
import { addressLines, showPhone } from './address-types';

describe('address text', () => {
  it('shows a stored phone number the way people write it', () => {
    expect(showPhone('+919876543210')).toBe('98765 43210');
    expect(showPhone('12345')).toBe('12345');
  });

  it('writes the name, the street and the city line', () => {
    expect(
      addressLines({
        name: 'Asha',
        line: '12 Lake Road',
        city: 'Kochi',
        state: 'Kerala',
        pin: '682001',
      }),
    ).toEqual(['Asha', '12 Lake Road', 'Kochi, Kerala 682001']);
  });
});
