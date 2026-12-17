// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { GiftWrapCopy } from '@playpeak/shared';
import { PriceRows } from '@/features/deal/price-rows';
import { OrderGiftNote } from './order-gift-note';

afterEach(cleanup);

const wrap: GiftWrapCopy = {
  style: 'peak',
  label: 'Mountain Peak',
  priceMinor: 4900,
  message: 'Happy birthday, Aarav!',
};

describe('gift wrap on an order (GIFT-9)', () => {
  it('shows the style and the message to the shopper', () => {
    render(<OrderGiftNote giftWrap={wrap} currency="INR" />);
    expect(screen.getByText('Gift wrap: Mountain Peak')).toBeTruthy();
    expect(screen.getByTestId('gift-message').textContent).toBe('Happy birthday, Aarav!');
  });

  it('says so when there is a wrap but no message', () => {
    render(<OrderGiftNote giftWrap={{ ...wrap, message: null }} currency="INR" />);
    expect(screen.getByText('No message.')).toBeTruthy();
  });

  it('marks the box for the team and gives the words to write on the card', () => {
    render(<OrderGiftNote giftWrap={wrap} currency="INR" forTeam />);
    expect(screen.getByRole('heading').textContent).toContain('pack this order');
    expect(document.body.textContent).toContain('Mountain Peak (₹49)');
    expect(document.body.textContent).toContain('Write on the card');
  });

  it('shows a message as plain words, never as markup', () => {
    const risky = { ...wrap, message: '<img src=x onerror=alert(1)><b>hi</b>' };
    render(<OrderGiftNote giftWrap={risky} currency="INR" forTeam />);
    const node = screen.getByTestId('gift-message');
    expect(node.textContent).toBe('<img src=x onerror=alert(1)><b>hi</b>');
    expect(node.querySelector('img, b')).toBeNull();
  });
});

describe('gift wrap in the price rows (GIFT-10)', () => {
  it('lists subtotal, the wrap and the total, and nothing extra without a wrap', () => {
    const { rerender } = render(
      <PriceRows
        subtotalMinor={49900}
        discountMinor={0}
        totalMinor={54800}
        currency="INR"
        giftWrapMinor={4900}
      />,
    );
    expect(screen.getByText('Subtotal')).toBeTruthy();
    expect(screen.getByText('Gift wrap')).toBeTruthy();
    expect(document.body.textContent).toContain('plus ₹49');
    expect(document.body.textContent).toContain('₹548');
    rerender(
      <PriceRows subtotalMinor={49900} discountMinor={0} totalMinor={49900} currency="INR" />,
    );
    expect(screen.queryByText('Subtotal')).toBeNull();
    expect(screen.queryByText('Gift wrap')).toBeNull();
  });

  it('keeps the deal row and adds the wrap after it', () => {
    render(
      <PriceRows
        subtotalMinor={100000}
        discountMinor={10000}
        totalMinor={94900}
        currency="INR"
        giftWrapMinor={4900}
        deal={{ label: 'Bundle deal', percentOff: 10 }}
      />,
    );
    const rows = Array.from(document.querySelectorAll('dt')).map((node) => node.textContent);
    expect(rows).toEqual(['Subtotal', 'Bundle deal (10% off board games)', 'Gift wrap', 'Total']);
  });
});
