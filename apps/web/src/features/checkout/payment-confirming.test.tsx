// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentConfirming } from './payment-confirming';

const replace = vi.fn();
const readPaymentStatus = vi.fn();

const router = { replace };
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('./checkout-requests', () => ({
  readPaymentStatus: (id: string) => readPaymentStatus(id),
}));

const answer = (status: string, orderId?: string) =>
  readPaymentStatus.mockResolvedValue({ ok: true, data: { status, orderId } });

beforeEach(() => {
  vi.useFakeTimers();
  replace.mockReset();
  readPaymentStatus.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const tick = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

describe('payment confirming', () => {
  it('says it is confirming, and keeps asking while the payment is pending', async () => {
    answer('pending');
    render(<PaymentConfirming paymentId="pay1" />);
    await tick(0);
    expect(screen.getByText('Confirming your payment.')).toBeTruthy();
    await tick(3000);
    await tick(3000);
    expect(readPaymentStatus).toHaveBeenCalledTimes(3);
    expect(readPaymentStatus).toHaveBeenCalledWith('pay1');
  });

  it('opens the order as soon as the payment completes', async () => {
    answer('completed', 'ord9');
    render(<PaymentConfirming paymentId="pay1" />);
    await tick(0);
    expect(replace).toHaveBeenCalledWith('/checkout/confirmation/ord9');
  });

  it('says it is taking longer after a minute, and keeps waiting', async () => {
    answer('pending');
    render(<PaymentConfirming paymentId="pay1" />);
    await tick(0);
    expect(screen.queryByText(/taking longer than usual/)).toBeNull();
    await tick(63_000);
    expect(
      screen.getByText(/This is taking longer than usual\. Your order will appear in your/),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'order history' }).getAttribute('href')).toBe(
      '/orders',
    );
    const calls = readPaymentStatus.mock.calls.length;
    await tick(3000);
    expect(readPaymentStatus.mock.calls.length).toBe(calls + 1);
  });

  it('stops and explains when the payment failed', async () => {
    answer('failed');
    render(<PaymentConfirming paymentId="pay1" />);
    await tick(0);
    expect(screen.getByText(/did not go through/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to checkout' }).getAttribute('href')).toBe(
      '/checkout',
    );
    await tick(10_000);
    expect(readPaymentStatus).toHaveBeenCalledTimes(1);
  });

  it('explains a refund after a stock-out and points back to the cart', async () => {
    answer('refunded');
    render(<PaymentConfirming paymentId="pay1" />);
    await tick(0);
    expect(screen.getByText(/sold out while you were paying/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to cart' }).getAttribute('href')).toBe('/cart');
  });
});
