// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CartData } from '@/features/cart/cart-types';
import { CheckoutScreen } from './checkout-screen';

const push = vi.fn();
const placeOrder = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('./checkout-requests', () => ({ placeOrder: (input: unknown) => placeOrder(input) }));

const cart: CartData = {
  items: [
    {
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
    },
  ],
  subtotalMinor: 100000,
  discountMinor: 0,
  totalMinor: 100000,
  deals: [],
  currency: 'INR',
  canCheckout: true,
};
const address = {
  id: 'a1',
  name: 'Asha',
  phone: '+919876543210',
  line: '12 Lake Road',
  city: 'Kochi',
  state: 'Kerala',
  pin: '682001',
  country: 'IN',
};
const providers = [{ id: 'fake', label: 'Test payment', mode: 'demo' as const }];

beforeEach(() => {
  push.mockReset();
  placeOrder.mockReset();
});
afterEach(cleanup);

describe('checkout screen', () => {
  it('shows the summary and a Pay button with the total', () => {
    render(<CheckoutScreen cart={cart} addresses={[address]} providers={providers} />);
    expect(screen.getByText(/River Race/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pay ₹1,000' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Simulate success/ })).toBeTruthy();
  });

  it('cannot pay until there is an address, and opens the form for the first one', () => {
    render(<CheckoutScreen cart={cart} addresses={[]} providers={providers} />);
    expect((screen.getByRole('button', { name: 'Pay ₹1,000' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(screen.getByRole('textbox', { name: /Full name/ })).toBeTruthy();
    expect(screen.getByText('Add an address to pay.')).toBeTruthy();
  });

  it('sends the address, a key and the chosen test outcome, then opens the confirmation', async () => {
    placeOrder.mockResolvedValue({ ok: true, data: { status: 'completed', order: { id: 'o1' } } });
    render(<CheckoutScreen cart={cart} addresses={[address]} providers={providers} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pay ₹1,000' }));
    expect(placeOrder).toHaveBeenCalledWith({
      addressId: 'a1',
      expectedTotalMinor: 100000,
      idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/),
      payment: { provider: 'fake' },
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/checkout/confirmation/o1'));
  });

  it('shows the bundle deal rows and asks to pay the discounted total, sending that total', async () => {
    const deal = {
      id: 'bundle-board-games',
      label: 'Bundle deal',
      percentOff: 10,
      eligibleUnits: 2,
      minUnits: 2,
      applied: true,
      savedMinor: 10000,
    };
    const discounted: CartData = {
      ...cart,
      items: [{ ...cart.items[0]!, inDeal: true, discountMinor: 10000 }],
      subtotalMinor: 100000,
      discountMinor: 10000,
      totalMinor: 90000,
      deals: [deal],
    };
    placeOrder.mockResolvedValue({ ok: true, data: { status: 'completed', order: { id: 'o1' } } });
    render(<CheckoutScreen cart={discounted} addresses={[address]} providers={providers} />);
    expect(screen.getByText('Subtotal')).toBeTruthy();
    expect(screen.getByText('Bundle deal (10% off board games)')).toBeTruthy();
    expect(document.body.textContent).toContain('₹100');
    await userEvent.click(screen.getByRole('button', { name: 'Pay ₹900' }));
    expect(placeOrder.mock.calls[0]![0].expectedTotalMinor).toBe(90000);
  });

  it('sends the shopper back to the cart when the total moved on', async () => {
    placeOrder.mockResolvedValue({
      ok: false,
      status: 409,
      code: 'CART_CHANGED',
      message: 'Your total changed. Please review your cart.',
    });
    render(<CheckoutScreen cart={cart} addresses={[address]} providers={providers} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pay ₹1,000' }));
    expect(await screen.findByText('Your total changed. Please review your cart.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to cart' }).getAttribute('href')).toBe('/cart');
  });

  it('goes to the processing page when the payment is still being confirmed', async () => {
    placeOrder.mockResolvedValue({ ok: true, data: { status: 'processing', paymentId: 'pay7' } });
    render(<CheckoutScreen cart={cart} addresses={[address]} providers={providers} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pay ₹1,000' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/checkout/processing/pay7'));
  });

  it('shows a declined payment above the button and lets the shopper try again with a new key', async () => {
    placeOrder.mockResolvedValue({
      ok: false,
      status: 402,
      code: 'PAYMENT_FAILED',
      message: 'The test payment was declined.',
    });
    render(<CheckoutScreen cart={cart} addresses={[address]} providers={providers} />);
    await userEvent.click(screen.getByRole('radio', { name: /Simulate failure/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Pay ₹1,000' }));
    expect(await screen.findByText('The test payment was declined.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Back to cart' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Pay ₹1,000' }));
    const [first, second] = placeOrder.mock.calls.map((c) => c[0].idempotencyKey);
    expect(second).not.toBe(first);
    expect(placeOrder.mock.calls[0]![0].payment).toEqual({ provider: 'fake', simulate: 'failure' });
  });

  it('keeps the same key after a lost connection, so a retry cannot charge twice', async () => {
    placeOrder.mockResolvedValue({ ok: false, status: 0, code: 'NETWORK', message: 'offline' });
    render(<CheckoutScreen cart={cart} addresses={[address]} providers={providers} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pay ₹1,000' }));
    await screen.findByText('offline');
    await userEvent.click(screen.getByRole('button', { name: 'Pay ₹1,000' }));
    expect(placeOrder.mock.calls[1]![0].idempotencyKey).toBe(
      placeOrder.mock.calls[0]![0].idempotencyKey,
    );
  });

  it('sends the shopper back to the cart when something sold out', async () => {
    placeOrder.mockResolvedValue({
      ok: false,
      status: 409,
      code: 'OUT_OF_STOCK',
      message: 'River Race just sold out.',
    });
    render(<CheckoutScreen cart={cart} addresses={[address]} providers={providers} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pay ₹1,000' }));
    expect(await screen.findByText('River Race just sold out.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to cart' }).getAttribute('href')).toBe('/cart');
  });
});
