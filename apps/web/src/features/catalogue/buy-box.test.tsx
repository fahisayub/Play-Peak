// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BuyBox } from './buy-box';

const push = vi.fn();
const toast = vi.fn();
const setCartQuantity = vi.fn();
let session: { status: string; user?: unknown } = { status: 'signed-out' };
let inCart: number | null = null;

vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('sonner', () => ({ toast: (message: string) => toast(message) }));
vi.mock('@/features/auth/use-session', () => ({ useSession: () => session }));
vi.mock('@/features/cart/use-cart-count', () => ({ useCartQuantity: () => inCart }));
vi.mock('@/features/cart/cart-requests', () => ({
  setCartQuantity: (...args: unknown[]) => setCartQuantity(...args),
}));

const box = (stock: number, inStock = true) => (
  <BuyBox productId="p1" slug="river-race" inStock={inStock} stock={stock} />
);

beforeEach(() => {
  push.mockReset();
  toast.mockReset();
  setCartQuantity.mockReset().mockResolvedValue({ ok: true, data: { currency: 'INR', deals: [] } });
  session = { status: 'signed-out' };
  inCart = null;
});
afterEach(cleanup);

describe('buy box', () => {
  it('sends a visitor to log in and back to the product', async () => {
    render(box(9));
    expect(screen.getByText('You will be asked to log in first.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(push).toHaveBeenCalledWith('/log-in?next=%2Fproducts%2Friver-race');
    expect(setCartQuantity).not.toHaveBeenCalled();
  });

  it('adds the chosen quantity to the cart for a signed-in shopper', async () => {
    session = { status: 'signed-in', user: { id: '1' } };
    render(box(9));
    await userEvent.click(screen.getByRole('button', { name: 'One more' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(setCartQuantity).toHaveBeenCalledWith('p1', 2);
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Added to your cart.'));
    expect(push).not.toHaveBeenCalled();
  });

  it('adds on top of what is already in the cart, and links to the cart', async () => {
    session = { status: 'signed-in', user: { id: '1' } };
    inCart = 2;
    render(box(9));
    expect(screen.getByText(/In your cart: 2/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'View cart' }).getAttribute('href')).toBe('/cart');
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    expect(setCartQuantity).toHaveBeenCalledWith('p1', 3);
  });

  it('stops offering more once the cart holds all the stock', () => {
    session = { status: 'signed-in', user: { id: '1' } };
    inCart = 3;
    render(box(3));
    expect(
      (screen.getByRole('button', { name: 'Add to cart' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.getByText(/most you can buy of this game/)).toBeTruthy();
  });

  it('shows the API message when the add fails', async () => {
    session = { status: 'signed-in', user: { id: '1' } };
    setCartQuantity.mockResolvedValue({ ok: false, message: 'Only 1 left.' });
    render(box(9));
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Only 1 left.'));
  });

  it('disables the button when out of stock, and says "Only N left" at 5 or fewer only', () => {
    const { unmount } = render(box(0, false));
    expect(
      (screen.getByRole('button', { name: 'Out of stock' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(screen.queryByRole('group', { name: 'Quantity' })).toBeNull();
    unmount();
    const low = render(box(3));
    expect(screen.getByText('Only 3 left')).toBeTruthy();
    low.unmount();
    render(box(6));
    expect(screen.queryByText(/Only/)).toBeNull();
  });

  it('keeps the quantity between 1 and the stock, and never above 10', async () => {
    render(box(2));
    const group = screen.getByRole('group', { name: 'Quantity' });
    const minus = within(group).getByRole('button', { name: 'One fewer' }) as HTMLButtonElement;
    const plus = within(group).getByRole('button', { name: 'One more' }) as HTMLButtonElement;
    expect(minus.disabled).toBe(true);
    await userEvent.click(plus);
    expect(group.querySelector('output')!.textContent).toBe('2');
    expect(plus.disabled).toBe(true);
    cleanup();
    render(box(50));
    const many = screen.getByRole('group', { name: 'Quantity' });
    for (let i = 0; i < 12; i++)
      await userEvent.click(within(many).getByRole('button', { name: 'One more' }));
    expect(many.querySelector('output')!.textContent).toBe('10');
    expect(screen.getByText(/up to 10 of one game/)).toBeTruthy();
  });
});
