// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { OrderTimeline } from './order-timeline';
import type { OrderData } from './order-types';

afterEach(cleanup);

const order = (status: OrderData['status'], history: [string, string][]) =>
  ({
    status,
    statusHistory: history.map(([s, at]) => ({ status: s, at })),
  }) as unknown as OrderData;

describe('order timeline', () => {
  it('shows the steps on one line with a date for each reached step and no "Not yet"', () => {
    render(
      <OrderTimeline
        order={order('packed', [
          ['placed', '2026-12-16T05:00:00Z'],
          ['packed', '2026-12-17T05:00:00Z'],
        ])}
      />,
    );
    const steps = within(screen.getByRole('list', { name: 'Order progress' })).getAllByRole(
      'listitem',
    );
    expect(steps.map((step) => step.textContent)).toEqual([
      'Placed16 Dec',
      'Packed17 Dec',
      'ShippedNot reached yet',
      'DeliveredNot reached yet',
    ]);
    expect(screen.queryByText('Not yet')).toBeNull();
    expect(steps[1]!.getAttribute('aria-current')).toBe('step');
  });

  it('ends a cancelled order with Cancelled', () => {
    render(
      <OrderTimeline
        order={order('cancelled', [
          ['placed', '2026-12-16T05:00:00Z'],
          ['cancelled', '2026-12-16T06:00:00Z'],
        ])}
      />,
    );
    const steps = screen.getAllByRole('listitem').map((step) => step.textContent);
    expect(steps).toEqual(['Placed16 Dec', 'Cancelled16 Dec']);
  });
});
