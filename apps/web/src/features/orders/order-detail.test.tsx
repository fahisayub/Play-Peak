// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OrderDetail } from './order-detail';
import type { OrderData } from './order-types';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(cleanup);

const order = (paymentMethod?: string | null, refund?: { status: 'pending' | 'refunded' } | null) =>
  ({
    id: 'o1',
    orderNumber: 'PP-1',
    createdAt: '2026-12-16T05:00:00Z',
    status: 'shipped',
    currency: 'INR',
    items: [],
    deals: [],
    giftWrap: null,
    address: { name: 'A', phone: '1', line: 'l', city: 'c', state: 's', pin: '1', country: 'IN' },
    statusHistory: [{ status: 'placed', at: '2026-12-16T05:00:00Z' }],
    paymentMethod,
    refund,
  }) as unknown as OrderData;

describe('order detail: how it was paid', () => {
  it('says how the order was paid when the provider told us', () => {
    render(<OrderDetail order={order('upi')} />);
    expect(screen.getByText(/Paid by UPI/)).toBeTruthy();
  });

  it('says nothing about it when unknown, and never shows a payment id', () => {
    render(<OrderDetail order={order(null)} />);
    expect(screen.queryByText(/Paid by/)).toBeNull();
    expect(document.body.textContent).not.toMatch(/pay_|rzp_/);
  });
});

describe('order detail: the refund', () => {
  it('says the money is on its way, or has been sent, after a cancel', () => {
    render(<OrderDetail order={order('upi', { status: 'pending' })} />);
    expect(screen.getByText(/refund is on its way/)).toBeTruthy();
    cleanup();
    render(<OrderDetail order={order('upi', { status: 'refunded' })} />);
    expect(screen.getByText(/refund has been sent/)).toBeTruthy();
  });

  it('says nothing about a refund when there is none', () => {
    render(<OrderDetail order={order('upi', null)} />);
    expect(screen.queryByText(/refund/i)).toBeNull();
  });
});
