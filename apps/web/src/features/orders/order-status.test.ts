import { describe, expect, it } from 'vitest';
import { timelineFor } from './order-status';

const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T06:00:00.000Z`;

describe('order timeline', () => {
  it('shows every step, with a time only for the ones reached', () => {
    const steps = timelineFor({
      status: 'packed',
      statusHistory: [
        { status: 'placed', at: at(1) },
        { status: 'packed', at: at(2) },
      ],
    });
    expect(steps.map((s) => [s.label, s.at])).toEqual([
      ['Placed', at(1)],
      ['Packed', at(2)],
      ['Shipped', null],
      ['Delivered', null],
    ]);
  });

  it('ends a cancelled order at "Cancelled"', () => {
    const steps = timelineFor({
      status: 'cancelled',
      statusHistory: [
        { status: 'placed', at: at(1) },
        { status: 'cancelled', at: at(3) },
      ],
    });
    expect(steps.map((s) => s.label)).toEqual(['Placed', 'Cancelled']);
    expect(steps.every((s) => s.at)).toBe(true);
  });
});
