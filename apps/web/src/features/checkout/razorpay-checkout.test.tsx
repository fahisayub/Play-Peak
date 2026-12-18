// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CartData } from '@/features/cart/cart-types';
import { CheckoutScreen } from './checkout-screen';
import type { ProviderData } from './checkout-types';

const push = vi.fn();
const placeOrder = vi.fn();
const confirmPayment = vi.fn();
const launch = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('./checkout-requests', () => ({
  placeOrder: (input: unknown) => placeOrder(input),
  confirmPayment: (id: string, proof: unknown) => confirmPayment(id, proof),
}));
vi.mock('./payment-launchers', () => ({
  PAYMENT_LAUNCHERS: { razorpay: (a: unknown) => launch(a) },
}));

const cart: CartData = {
  items: [
    {
      productId: 'p1',
      name: 'River Race',
      slug: 'river-race',
      imageUrl: null,
      quantity: 1,
      priceMinor: 50000,
      priceSeenMinor: 50000,
      lineTotalMinor: 50000,
      discountMinor: 0,
      inDeal: false,
      stock: 9,
      hasSmallParts: false,
      problems: [],
    },
  ],
  subtotalMinor: 50000,
  discountMinor: 0,
  totalMinor: 50000,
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
const label = 'UPI, cards and net banking';
const test: ProviderData[] = [{ id: 'razorpay', label, mode: 'test' }];
const live: ProviderData[] = [{ id: 'razorpay', label, mode: 'live' }];
const action = {
  ok: true,
  data: {
    status: 'requires_action',
    paymentId: 'pay1',
    provider: 'razorpay',
    clientData: { orderId: 'order_1' },
  },
};

const pay = () => userEvent.click(screen.getByRole('button', { name: 'Pay ₹500' }));
const show = (
  providers = test,
  openPayment = null as { paymentId: string; createdAt: string } | null,
) =>
  render(
    <CheckoutScreen
      cart={cart}
      addresses={[address]}
      providers={providers}
      openPayment={openPayment}
    />,
  );

beforeEach(() => {
  for (const fn of [push, placeOrder, confirmPayment, launch]) fn.mockReset();
  placeOrder.mockResolvedValue(action);
});
afterEach(cleanup);

describe('paying with Razorpay', () => {
  it('shows no simulate buttons and no choice of provider when Razorpay is the only one (PAY-12)', () => {
    for (const providers of [test, live]) {
      show(providers);
      expect(document.body.textContent ?? '').not.toMatch(/simulate/i);
      expect(screen.queryByRole('radio', { name: /success|failure|test payment/i })).toBeNull();
      expect(screen.getByRole('button', { name: 'Pay ₹500' })).toBeTruthy();
      cleanup();
    }
  });

  it('says plainly that a test payment takes no money, and says nothing of the kind when live', () => {
    show();
    expect(screen.getByText('Test payment. No money is taken.')).toBeTruthy();
    cleanup();
    show(live);
    expect(screen.queryByText('Test payment. No money is taken.')).toBeNull();
  });

  it('opens the window only when Pay is pressed, confirms what it brings back, and opens the order', async () => {
    launch.mockResolvedValue({ kind: 'proof', proof: { razorpay_payment_id: 'pay_9' } });
    confirmPayment.mockResolvedValue({ ok: true, data: { status: 'completed', orderId: 'o7' } });
    show();
    expect(launch).not.toHaveBeenCalled();
    await pay();
    await waitFor(() => expect(push).toHaveBeenCalledWith('/checkout/confirmation/o7'));
    expect(launch).toHaveBeenCalledWith({ paymentId: 'pay1', clientData: { orderId: 'order_1' } });
    expect(confirmPayment).toHaveBeenCalledWith('pay1', { razorpay_payment_id: 'pay_9' });
  });

  it('waits on the confirming page when the shop could not confirm yet', async () => {
    launch.mockResolvedValue({ kind: 'proof', proof: { razorpay_payment_id: 'pay_9' } });
    confirmPayment.mockResolvedValue({ ok: true, data: { status: 'pending' } });
    show();
    await pay();
    await waitFor(() => expect(push).toHaveBeenCalledWith('/checkout/processing/pay1'));
  });

  it('also waits there when the confirmation request itself was lost', async () => {
    launch.mockResolvedValue({ kind: 'proof', proof: { razorpay_payment_id: 'pay_9' } });
    confirmPayment.mockResolvedValue({ ok: false, status: 0, code: 'NETWORK', message: 'x' });
    show();
    await pay();
    await waitFor(() => expect(push).toHaveBeenCalledWith('/checkout/processing/pay1'));
  });

  it('stays on checkout with a calm message when the window is closed, and reuses the same key', async () => {
    launch.mockResolvedValue({ kind: 'closed' });
    show();
    await pay();
    expect((await screen.findByRole('alert')).textContent).toContain(
      'You closed the payment window',
    );
    expect(push).not.toHaveBeenCalled();
    expect(confirmPayment).not.toHaveBeenCalled();
    await pay();
    await waitFor(() => expect(placeOrder).toHaveBeenCalledTimes(2));
    expect(placeOrder.mock.calls[1]?.[0].idempotencyKey).toBe(
      placeOrder.mock.calls[0]?.[0].idempotencyKey,
    );
  });

  it('says so when the window could not be opened, and charges nothing', async () => {
    launch.mockResolvedValue({ kind: 'unavailable' });
    show();
    await pay();
    expect((await screen.findByRole('alert')).textContent).toContain(
      'could not open the payment window',
    );
    expect(confirmPayment).not.toHaveBeenCalled();
  });

  it('is not left stuck on a loading button after the window closes', async () => {
    launch.mockResolvedValue({ kind: 'closed' });
    show();
    await pay();
    await screen.findByRole('alert');
    expect((screen.getByRole('button', { name: 'Pay ₹500' }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });
});

describe('a payment still being confirmed', () => {
  it('is mentioned above the Pay button with a link to watch it', () => {
    show(test, { paymentId: 'pay5', createdAt: '2026-12-18T10:00:00.000Z' });
    expect(screen.getByText(/still confirming a payment you started/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Check on it' }).getAttribute('href')).toBe(
      '/checkout/processing/pay5',
    );
  });

  it('is not mentioned when there is none', () => {
    show();
    expect(screen.queryByText(/still confirming/)).toBeNull();
  });
});

describe('choosing a way to pay', () => {
  const both: ProviderData[] = [{ id: 'fake', label: 'Test payment', mode: 'demo' }, ...test];

  it('offers a choice only when more than one way is on, and shows the chosen way’s panel', async () => {
    show(both);
    expect(screen.getByRole('radio', { name: 'Test payment' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Simulate success/ })).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: 'UPI, cards and net banking' }));
    expect(screen.getByText('Test payment. No money is taken.')).toBeTruthy();
    expect(screen.queryByRole('radio', { name: /Simulate success/ })).toBeNull();
  });

  it('sends the way that was chosen', async () => {
    placeOrder.mockResolvedValue({ ok: true, data: { status: 'completed', order: { id: 'o1' } } });
    show(both);
    await userEvent.click(screen.getByRole('radio', { name: 'UPI, cards and net banking' }));
    await pay();
    expect(placeOrder.mock.calls[0]?.[0].payment).toEqual({ provider: 'razorpay' });
  });

  it('shows no picker for a single way', () => {
    show(test);
    expect(screen.queryByText('How would you like to pay?')).toBeNull();
  });
});
