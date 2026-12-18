// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserRole } from '@playpeak/shared';
import type { AdminOrder, AdminPayment, AdminPaymentRow } from './admin-types';
import { CancelRefundButton } from './cancel-refund-button';
import { OrderPaymentBlock } from './order-payment-block';
import { PaymentDetailScreen } from './payment-detail-screen';
import { PaymentsScreen } from './payments-screen';

const apiRequest = vi.fn();
let role: UserRole = 'admin';
vi.mock('@/lib/api/browser-request', () => ({ apiRequest: (...a: unknown[]) => apiRequest(...a) }));
vi.mock('sonner', () => ({ toast: vi.fn() }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock('@/features/auth/use-session', () => ({
  useSession: () => ({
    status: 'signed-in',
    user: { id: 'me', name: 'Me', email: 'me@x.com', role },
  }),
}));

const row = (n: number, extra: Partial<AdminPaymentRow> = {}): AdminPaymentRow => ({
  id: `p${n}`,
  createdAt: '2026-12-01T10:00:00.000Z',
  customerName: 'Asha',
  amountMinor: 150000,
  currency: 'INR',
  method: 'upi',
  status: 'completed',
  order: { id: 'o1', orderNumber: 'PP-0001' },
  ...extra,
});

const payment = (extra: Partial<AdminPayment> = {}): AdminPayment => ({
  ...row(1),
  provider: 'razorpay',
  providerRef: 'order_Abc',
  providerPaymentRef: 'pay_Xyz',
  refundRef: null,
  refundedAt: null,
  failureReason: null,
  customer: { id: 'u1', name: 'Asha', email: 'asha@example.com' },
  items: [{ name: 'Catan', quantity: 2, priceMinor: 75000 }],
  order: { id: 'o1', orderNumber: 'PP-0001', status: 'placed' },
  timeline: [
    { event: 'started', at: '2026-12-01T10:00:00.000Z', by: null, note: null },
    { event: 'refund_due', at: '2026-12-01T11:00:00.000Z', by: 'Ada', note: 'Damaged' },
  ],
  canCheck: false,
  canRetryRefund: false,
  ...extra,
});

beforeEach(() => {
  apiRequest.mockReset();
  role = 'admin';
});
afterEach(cleanup);

describe('the payments list', () => {
  it('shows each payment in plain words, with the refunds-due count above', async () => {
    apiRequest.mockResolvedValue({
      ok: true,
      data: [row(1), row(2, { status: 'refund_pending', method: null, order: null })],
      meta: { nextCursor: null, refundsDue: 1 },
    });
    render(<PaymentsScreen />);
    expect(await screen.findByText('1 refund is due.', { exact: false })).toBeTruthy();
    const table = screen.getByRole('table', { name: 'Payments' });
    expect(within(table).getByText('Paid')).toBeTruthy();
    expect(within(table).getByText('Refund due')).toBeTruthy();
    expect(within(table).getByText('UPI')).toBeTruthy();
    expect(within(table).getByText('No order')).toBeTruthy();
    expect(within(table).getAllByRole('link')[0]?.getAttribute('href')).toBe('/admin/payments/p1');
  });

  it('searches and filters by asking the API again', async () => {
    apiRequest.mockResolvedValue({ ok: true, data: [], meta: { nextCursor: null, refundsDue: 0 } });
    render(<PaymentsScreen />);
    await screen.findByText('No payments here yet.');
    await userEvent.type(screen.getByRole('textbox', { name: 'Search' }), 'PP-0001');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith('GET', expect.stringContaining('q=PP-0001')),
    );
  });
});

describe('one payment', () => {
  it('shows the ids to find it in the provider’s dashboard, and a timeline with who did what', async () => {
    apiRequest.mockResolvedValue({ ok: true, data: payment() });
    render(<PaymentDetailScreen id="p1" />);
    expect(await screen.findByText('pay_Xyz')).toBeTruthy();
    expect(screen.getByText('order_Abc')).toBeTruthy();
    expect(screen.getByText(/Asha, asha@example.com/)).toBeTruthy();
    expect(screen.getByText('Refund due')).toBeTruthy();
    expect(screen.getByText(/by Ada/)).toBeTruthy();
    expect(screen.getByText('Damaged')).toBeTruthy();
  });

  it('offers "Check" while waiting, to any staff', async () => {
    role = 'manager';
    apiRequest.mockResolvedValueOnce({
      ok: true,
      data: payment({ status: 'pending', canCheck: true }),
    });
    render(<PaymentDetailScreen id="p1" />);
    apiRequest.mockResolvedValueOnce({ ok: true, data: payment({ status: 'completed' }) });
    await userEvent.click(await screen.findByRole('button', { name: /Check with the provider/ }));
    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith('POST', '/api/v1/admin/payments/p1/check'),
    );
  });

  it('offers the refund retry to admins, and only explains it to managers', async () => {
    apiRequest.mockResolvedValue({
      ok: true,
      data: payment({ status: 'refund_pending', canRetryRefund: true }),
    });
    render(<PaymentDetailScreen id="p1" />);
    expect(await screen.findByRole('button', { name: 'Try the refund again' })).toBeTruthy();
    cleanup();
    role = 'manager';
    render(<PaymentDetailScreen id="p1" />);
    expect(await screen.findByText('Only an admin can send the refund again.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try the refund again' })).toBeNull();
  });
});

const order = {
  id: 'o1',
  orderNumber: 'PP-0001',
  totalMinor: 150000,
  currency: 'INR',
  status: 'placed',
  payment: {
    provider: 'razorpay',
    method: 'card',
    outcome: 'completed',
    paymentId: 'p1',
    providerPaymentRef: 'pay_Xyz',
    status: 'completed',
    refundedAt: null,
  },
} as unknown as AdminOrder;

describe('the order page', () => {
  it('shows how it was paid with a link to the payment', () => {
    render(<OrderPaymentBlock order={order} />);
    expect(screen.getByText('Card')).toBeTruthy();
    expect(screen.getByText('Paid')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open the payment' }).getAttribute('href')).toBe(
      '/admin/payments/p1',
    );
  });

  it('names the amount and needs a reason before it cancels and refunds', async () => {
    const done = vi.fn();
    apiRequest.mockResolvedValue({ ok: true, data: { ...order, status: 'cancelled' } });
    render(<CancelRefundButton order={order} onDone={done} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel and refund' }));
    const confirm = screen.getByRole('button', { name: 'Cancel and refund ₹1,500' });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Why are you cancelling?' }),
      'Damaged',
    );
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(apiRequest).toHaveBeenCalledWith('POST', '/api/v1/admin/orders/o1/cancel', {
        reason: 'Damaged',
      }),
    );
    await waitFor(() => expect(done).toHaveBeenCalled());
  });

  it('keeps the dialog open and says what went wrong when the refund is refused', async () => {
    apiRequest.mockResolvedValue({
      ok: false,
      status: 409,
      code: 'INVALID_STATE',
      message: 'Already shipped.',
    });
    render(<CancelRefundButton order={order} onDone={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel and refund' }));
    await userEvent.type(
      screen.getByRole('textbox', { name: 'Why are you cancelling?' }),
      'Because',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel and refund ₹1,500' }));
    expect(await screen.findByText('Already shipped.')).toBeTruthy();
  });
});
