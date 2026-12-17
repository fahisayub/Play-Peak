// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OrderData } from '@/features/orders/order-types';
import { OrderItems } from '@/features/orders/order-items';
import { CategoryOffer } from './category-offer';
import { ProductDealNote } from './product-deal-note';
import { PriceRows } from './price-rows';

let cart: unknown = null;
vi.mock('@/features/cart/use-cart-count', () => ({ useCartData: () => cart }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(cleanup);

describe('price rows', () => {
  it('shows only the total when there is no discount', () => {
    render(<PriceRows subtotalMinor={50000} discountMinor={0} totalMinor={50000} currency="INR" />);
    expect(screen.queryByText('Subtotal')).toBeNull();
    expect(screen.getByText('₹500')).toBeTruthy();
  });

  it('lists the subtotal, the deal as a minus and the total, readable by a screen reader', () => {
    render(
      <PriceRows
        subtotalMinor={100000}
        discountMinor={10000}
        totalMinor={90000}
        currency="INR"
        deal={{ label: 'Bundle deal', percentOff: 10 }}
      />,
    );
    expect(screen.getByText('Bundle deal (10% off board games)')).toBeTruthy();
    expect(document.body.textContent).toContain('minus ₹100');
    expect(screen.getByText('₹900')).toBeTruthy();
  });
});

describe('product page note', () => {
  it('states the offer first, then what buying with the game in the cart saves', () => {
    cart = null;
    const { rerender } = render(<ProductDealNote productId="p2" priceMinor={60000} />);
    expect(document.body.textContent).toContain(
      'Bundle deal: any 2 board games, 10% off. Applied automatically in your cart.',
    );
    cart = {
      currency: 'INR',
      deals: [
        {
          id: 'x',
          label: 'Bundle deal',
          percentOff: 10,
          eligibleUnits: 1,
          minUnits: 2,
          applied: false,
          savedMinor: 0,
        },
      ],
      items: [
        { productId: 'p1', name: 'River Race', priceMinor: 50000, quantity: 1, inDeal: true },
      ],
    };
    rerender(<ProductDealNote productId="p2" priceMinor={60000} />);
    expect(document.body.textContent).toContain('buy this with River Race and save ₹110 on both.');
  });
});

describe('category offer', () => {
  it('says the offer once, in the same words', () => {
    render(<CategoryOffer />);
    expect(document.body.textContent).toContain(
      'Bundle deal: any 2 board games, 10% off. Applied automatically in your cart.',
    );
  });
});

describe('order items', () => {
  const order = (over: Partial<OrderData> = {}): OrderData => ({
    id: 'o1',
    orderNumber: 'PP-000001',
    createdAt: '2026-12-16T10:00:00.000Z',
    totalMinor: 90000,
    currency: 'INR',
    status: 'placed',
    items: [
      {
        productId: 'p1',
        name: 'River Race',
        priceMinor: 100000,
        quantity: 1,
        lineTotalMinor: 100000,
        discountMinor: 10000,
        slug: null,
      },
    ],
    subtotalMinor: 100000,
    discountMinor: 10000,
    deals: [{ id: 'x', label: 'Bundle deal', percentOff: 10, amountMinor: 10000 }],
    giftWrap: null,
    address: {
      name: 'A',
      phone: '1',
      line: 'l',
      city: 'c',
      state: 's',
      pin: '1',
      country: 'IN',
    },
    statusHistory: [],
    ...over,
  });

  it('shows what was saved on the line and the totals as they were paid', () => {
    render(<OrderItems order={order()} />);
    expect(screen.getByText('Bundle deal (10% off board games)')).toBeTruthy();
    expect(screen.getByText('Total (no shipping charge)')).toBeTruthy();
    expect(screen.getByText('₹900')).toBeTruthy();
  });

  it('shows an order from before the deal with its total only', () => {
    render(
      <OrderItems
        order={order({
          discountMinor: 0,
          deals: [],
          totalMinor: 100000,
          items: [{ ...order().items[0]!, discountMinor: 0 }],
        })}
      />,
    );
    expect(screen.queryByText('Subtotal')).toBeNull();
    expect(screen.queryByText(/Bundle deal/)).toBeNull();
  });
});
