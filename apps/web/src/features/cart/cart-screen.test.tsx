// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CartScreen } from './cart-screen';
import type { CartData, CartLineData } from './cart-types';

const setCartQuantity = vi.fn();
const readCart = vi.fn();
const removeFromCart = vi.fn();
const clearCart = vi.fn();
const toast = vi.fn();

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('sonner', () => ({ toast: (...args: unknown[]) => toast(...args) }));
vi.mock('./cart-requests', () => ({
  setCartQuantity: (...a: unknown[]) => setCartQuantity(...a),
  readCart: () => readCart(),
  removeFromCart: (...a: unknown[]) => removeFromCart(...a),
  clearCart: () => clearCart(),
}));

const line = (over: Partial<CartLineData> = {}): CartLineData => ({
  productId: 'p1',
  name: 'River Race',
  slug: 'river-race',
  imageUrl: null,
  quantity: 2,
  priceMinor: 50000,
  priceSeenMinor: 50000,
  lineTotalMinor: 100000,
  discountMinor: 0,
  inDeal: false,
  stock: 9,
  hasSmallParts: false,
  problems: [],
  ...over,
});

const noDeal = {
  id: 'bundle-board-games',
  label: 'Bundle deal',
  percentOff: 10,
  eligibleUnits: 0,
  minUnits: 2,
  applied: false,
  savedMinor: 0,
};

const cartOf = (items: CartLineData[], canCheckout = true): CartData => {
  const subtotalMinor = items.reduce((sum, l) => sum + l.lineTotalMinor, 0);
  const discountMinor = items.reduce((sum, l) => sum + l.discountMinor, 0);
  const units = items.filter((l) => l.inDeal).reduce((sum, l) => sum + l.quantity, 0);
  return {
    items,
    subtotalMinor,
    discountMinor,
    totalMinor: subtotalMinor - discountMinor,
    deals: [
      { ...noDeal, eligibleUnits: units, applied: discountMinor > 0, savedMinor: discountMinor },
    ],
    currency: 'INR',
    canCheckout,
  };
};

beforeEach(() => {
  for (const fn of [setCartQuantity, readCart, removeFromCart, clearCart, toast]) fn.mockReset();
});
afterEach(cleanup);

describe('cart screen', () => {
  it('says the cart is empty and offers the shop', () => {
    render(<CartScreen initial={cartOf([])} />);
    expect(screen.getByText('Your cart is empty.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Browse games' }).getAttribute('href')).toBe(
      '/products',
    );
  });

  it('shows the total, the free-shipping line and a Check out link', () => {
    render(<CartScreen initial={cartOf([line()])} />);
    expect(screen.getByText('No shipping charge.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Check out' }).getAttribute('href')).toBe('/checkout');
    expect(screen.getAllByText('₹1,000').length).toBeGreaterThan(0);
  });

  it('saves a new quantity at once and shows the cart the API answers with', async () => {
    const next = cartOf([line({ quantity: 3, lineTotalMinor: 150000 })]);
    setCartQuantity.mockResolvedValue({ ok: true, data: next });
    render(<CartScreen initial={cartOf([line()])} />);
    await userEvent.click(screen.getByRole('button', { name: 'One more' }));
    expect(setCartQuantity).toHaveBeenCalledWith('p1', 3);
    await waitFor(() => expect(screen.getAllByText('₹1,500').length).toBeGreaterThan(0));
  });

  it('blocks checkout and asks to accept a price change', async () => {
    const changed = line({ priceSeenMinor: 40000, problems: ['PRICE_CHANGED'] });
    render(<CartScreen initial={cartOf([changed], false)} />);
    expect(screen.getByText(/price changed from ₹400 to ₹500/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Check out' })).toBeNull();
    const accepted = cartOf([line()]);
    setCartQuantity.mockResolvedValue({ ok: true, data: accepted });
    readCart.mockResolvedValue({ ok: true, data: accepted });
    await userEvent.click(screen.getByRole('button', { name: 'Accept changes' }));
    expect(setCartQuantity).toHaveBeenCalledWith('p1', 2);
    await waitFor(() => expect(screen.getByRole('link', { name: 'Check out' })).toBeTruthy());
  });

  it('marks an unavailable game and offers only to remove it', () => {
    const gone = line({ stock: 0, problems: ['UNAVAILABLE'] });
    render(<CartScreen initial={cartOf([gone], false)} />);
    expect(screen.getByText(/not available now\. Remove it to check out/)).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Quantity' })).toBeNull();
    expect(screen.getByRole('button', { name: /Remove/ })).toBeTruthy();
  });

  it('removes a game and offers undo', async () => {
    removeFromCart.mockResolvedValue({ ok: true, data: cartOf([]) });
    render(<CartScreen initial={cartOf([line()])} />);
    await userEvent.click(screen.getByRole('button', { name: /Remove/ }));
    await waitFor(() => expect(screen.getByText('Your cart is empty.')).toBeTruthy());
    expect(toast).toHaveBeenCalledWith(
      'Removed River Race.',
      expect.objectContaining({ action: expect.objectContaining({ label: 'Undo' }) }),
    );
  });

  it('clears the cart only after the shopper confirms', async () => {
    clearCart.mockResolvedValue({ ok: true, data: cartOf([]) });
    render(<CartScreen initial={cartOf([line()])} />);
    await userEvent.click(screen.getByRole('button', { name: 'Clear cart' }));
    expect(clearCart).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(
      Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'Clear cart')!,
    );
    await waitFor(() => expect(clearCart).toHaveBeenCalledTimes(1));
  });

  it('shows the API message and the real cart when a change is refused', async () => {
    setCartQuantity.mockResolvedValue({ ok: false, message: 'Only 2 left.' });
    readCart.mockResolvedValue({ ok: true, data: cartOf([line({ stock: 2 })]) });
    render(<CartScreen initial={cartOf([line()])} />);
    await userEvent.click(screen.getByRole('button', { name: 'One fewer' }));
    await waitFor(() => expect(screen.getByText('Only 2 left.')).toBeTruthy());
    expect(readCart).toHaveBeenCalled();
  });
});

describe('a game someone else is paying for', () => {
  it('says so when it is the last one, and offers only to remove it', () => {
    render(<CartScreen initial={cartOf([line({ stock: 0, problems: ['RESERVED'] })], false)} />);
    expect(screen.getByText(/Someone else is paying for the last one/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /more|increase/i })).toBeNull();
    expect(screen.getByRole('button', { name: 'Check out' }).hasAttribute('disabled')).toBe(true);
  });

  it('says how many are free when only some are held, and does not offer to accept it as a change', () => {
    render(<CartScreen initial={cartOf([line({ stock: 1, problems: ['RESERVED'] })], false)} />);
    expect(screen.getByText(/Only 1 free right now, because someone else is paying/)).toBeTruthy();
    expect(screen.queryByText(/changed since/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /accept|update/i })).toBeNull();
  });
});
