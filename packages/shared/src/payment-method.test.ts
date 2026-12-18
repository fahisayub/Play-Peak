import { describe, expect, it } from 'vitest';
import { paidByLine } from './payment-method';

describe('paidByLine', () => {
  it('names the way the shopper paid', () => {
    expect(paidByLine('upi')).toBe('Paid by UPI');
    expect(paidByLine('card')).toBe('Paid by card');
    expect(paidByLine('netbanking')).toBe('Paid by net banking');
  });

  it('stays general for a way it has no word for, and says nothing when unknown', () => {
    expect(paidByLine('other')).toBe('Paid by an online payment');
    expect(paidByLine(undefined)).toBeNull();
    expect(paidByLine(null)).toBeNull();
  });
});
