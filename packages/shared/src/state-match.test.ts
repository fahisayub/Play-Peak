import { describe, expect, it } from 'vitest';
import { INDIAN_STATES } from './indian-states';
import { matchIndianState } from './state-match';

describe('matchIndianState', () => {
  it('knows every state and territory in our list by its own name, in any case', () => {
    for (const state of INDIAN_STATES) {
      expect(matchIndianState(state)).toBe(state);
      expect(matchIndianState(state.toUpperCase())).toBe(state);
    }
  });

  it('maps the other spellings maps use', () => {
    expect(matchIndianState('NCT of Delhi')).toBe('Delhi');
    expect(matchIndianState('Orissa')).toBe('Odisha');
    expect(matchIndianState('Pondicherry')).toBe('Puducherry');
    expect(matchIndianState('Jammu & Kashmir')).toBe('Jammu and Kashmir');
    expect(matchIndianState('Andaman & Nicobar Islands')).toBe('Andaman and Nicobar Islands');
    expect(matchIndianState('Daman and Diu')).toBe('Dadra and Nagar Haveli and Daman and Diu');
    expect(matchIndianState('  State of   Kerala ')).toBe('Kerala');
  });

  it('answers null for anything else, including nothing', () => {
    expect(matchIndianState('Bavaria')).toBeNull();
    expect(matchIndianState('')).toBeNull();
    expect(matchIndianState(undefined)).toBeNull();
    expect(matchIndianState(null)).toBeNull();
  });
});
