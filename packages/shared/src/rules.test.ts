import { describe, expect, it } from 'vitest';
import {
  canCancelOrder,
  formatDate,
  formatMinor,
  isValidGtin,
  majorToMinor,
  nextOrderStatus,
  slugify,
  stageForBoxAge,
  statusForCode,
  ORDER_STATUSES,
} from './index';

describe('age stages', () => {
  it('files a box age under the next stage up', () => {
    expect(stageForBoxAge(1).name).toBe('Base Camp');
    expect(stageForBoxAge(3).name).toBe('Base Camp');
    expect(stageForBoxAge(4).name).toBe('Trail');
    expect(stageForBoxAge(6).name).toBe('Ridge');
    expect(stageForBoxAge(9).name).toBe('Summit');
    expect(stageForBoxAge(12).minAge).toBe(12);
  });
});

describe('order status', () => {
  it('moves one step at a time and stops at the end', () => {
    expect(nextOrderStatus('placed')).toBe('packed');
    expect(nextOrderStatus('packed')).toBe('shipped');
    expect(nextOrderStatus('shipped')).toBe('delivered');
    expect(nextOrderStatus('delivered')).toBeNull();
    expect(nextOrderStatus('cancelled')).toBeNull();
  });

  it('lets a shopper cancel only a placed order', () => {
    const cancellable = ORDER_STATUSES.filter(canCancelOrder);
    expect(cancellable).toEqual(['placed']);
  });
});

describe('error codes', () => {
  it('pairs each code with its status', () => {
    expect(statusForCode('NOT_FOUND')).toBe(404);
    expect(statusForCode('STALE_VERSION')).toBe(409);
    expect(statusForCode('RATE_LIMITED')).toBe(429);
  });
});

describe('money', () => {
  it('shows rupees with Indian grouping', () => {
    expect(formatMinor(129900)).toBe('₹1,299');
    expect(formatMinor(999900)).toBe('₹9,999');
    expect(formatMinor(12345600)).toBe('₹1,23,456');
    expect(formatMinor(129950)).toBe('₹1,299.50');
  });

  it('turns an entered amount into whole paise', () => {
    expect(majorToMinor('1299')).toBe(129900);
    expect(majorToMinor('1299.5')).toBe(129950);
    expect(majorToMinor(0.1)).toBe(10);
    expect(majorToMinor('12.345')).toBeNull();
    expect(majorToMinor('-5')).toBeNull();
    expect(majorToMinor('abc')).toBeNull();
  });
});

describe('dates', () => {
  it('prints India time whatever the server zone is', () => {
    const utc = new Date('2026-12-14T06:00:00.000Z');
    expect(formatDate(utc)).toBe('14 Dec 2026, 11:30 am');
    expect(formatDate(utc, { withTime: false })).toBe('14 Dec 2026');
    expect(formatDate(utc, { timeZone: 'UTC' })).toBe('14 Dec 2026, 6:00 am');
  });

  it('moves to the next day after 6:30 pm UTC', () => {
    expect(formatDate('2026-12-14T19:00:00.000Z', { withTime: false })).toBe('15 Dec 2026');
  });
});

describe('barcodes', () => {
  it('accepts real check digits and refuses wrong ones', () => {
    expect(isValidGtin('4006381333931')).toBe(true);
    expect(isValidGtin('4006381333932')).toBe(false);
    expect(isValidGtin('12345')).toBe(false);
    expect(isValidGtin('40063813339aa')).toBe(false);
  });
});

describe('slugs', () => {
  it('makes plain addresses', () => {
    expect(slugify('Ticket to Ride!')).toBe('ticket-to-ride');
    expect(slugify('Tom & Jerry: Café')).toBe('tom-and-jerry-cafe');
    expect(slugify('  --Hello--  ')).toBe('hello');
  });
});
