// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomersScreen } from './customers-screen';
import { OrdersScreen } from './orders-screen';
import { ReviewsScreen } from './reviews-screen';

const apiRequest = vi.fn();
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
    user: { id: 'me', name: 'Me', email: 'me@x.com', role: 'admin' },
  }),
}));

const order = (n: number) => ({
  id: `o${n}`,
  orderNumber: `PP-000${n}`,
  createdAt: '2026-12-01T10:00:00.000Z',
  totalMinor: 150000,
  currency: 'INR',
  status: 'placed',
  customerName: 'Asha',
});

beforeEach(() => apiRequest.mockReset());
afterEach(cleanup);

describe('admin orders list', () => {
  it('shows the rows and loads the next page with the cursor', async () => {
    apiRequest
      .mockResolvedValueOnce({ ok: true, data: [order(1)], meta: { nextCursor: 'c1' } })
      .mockResolvedValueOnce({ ok: true, data: [order(2)], meta: { nextCursor: null } });
    render(<OrdersScreen />);
    expect(await screen.findByText('PP-0001')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('PP-0002')).toBeTruthy();
    expect(apiRequest.mock.calls[1]?.[1]).toContain('cursor=c1');
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('starts again from the first page when the status filter changes', async () => {
    apiRequest.mockResolvedValue({ ok: true, data: [order(1)], meta: { nextCursor: null } });
    render(<OrdersScreen />);
    await screen.findByText('PP-0001');
    // jsdom lacks three browser functions the drop-down list uses.
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.releasePointerCapture ??= () => undefined;
    Element.prototype.scrollIntoView ??= () => undefined;
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Shipped' }));
    await waitFor(() => expect(apiRequest.mock.calls.at(-1)?.[1]).toContain('status=shipped'));
    expect(apiRequest.mock.calls.at(-1)?.[1]).not.toContain('cursor');
  });

  it('says so when there are no orders, and offers a retry when loading fails', async () => {
    apiRequest.mockResolvedValueOnce({ ok: true, data: [], meta: { nextCursor: null } });
    render(<OrdersScreen />);
    expect(await screen.findByText('No orders here yet.')).toBeTruthy();
    cleanup();
    apiRequest.mockResolvedValueOnce({ ok: false, status: 500, code: 'X', message: 'Down.' });
    render(<OrdersScreen />);
    expect(await screen.findByText('Down.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });
});

describe('admin customers list', () => {
  it('gives no disable action on the admin’s own row', async () => {
    const person = (id: string, name: string) => ({
      id,
      name,
      email: `${name}@x.com`,
      createdAt: '2026-12-01T10:00:00.000Z',
      disabled: false,
    });
    apiRequest.mockResolvedValueOnce({
      ok: true,
      data: [person('me', 'Me'), person('u2', 'Asha')],
      meta: { nextCursor: null },
    });
    render(<CustomersScreen />);
    await screen.findByText('Asha');
    expect(screen.getAllByRole('button', { name: 'Disable' })).toHaveLength(1);
  });
});

describe('admin reviews queue', () => {
  const review = {
    id: 'r1',
    productId: 'p1',
    productName: 'River Race',
    rating: 4,
    title: 'Fun',
    body: 'Loved it',
    authorName: 'Asha',
    createdAt: '2026-12-01T10:00:00.000Z',
    status: 'pending',
    version: 3,
  };

  /** The screen also lists summaries (spec 005), so replies are matched to the address, not to the order. */
  const answerByAddress = (decision: unknown) =>
    apiRequest.mockImplementation(async (method: string, path = '') => {
      if (path.startsWith('/api/v1/admin/review-summaries')) {
        return { ok: true, data: { enabled: true, items: [] } };
      }
      return method === 'GET' ? { ok: true, data: [review], meta: { nextCursor: null } } : decision;
    });

  it('publishes with the version it read and takes the row off the waiting list', async () => {
    answerByAddress({ ok: true, data: { ...review, status: 'published', version: 4 } });
    render(<ReviewsScreen />);
    await screen.findByText('River Race');
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(screen.queryByText('River Race')).toBeNull());
    expect(apiRequest.mock.calls.find(([method]) => method === 'PATCH')).toEqual([
      'PATCH',
      '/api/v1/admin/reviews/r1',
      { status: 'published', version: 3 },
    ]);
  });

  it('shows the stale-version message and keeps the review', async () => {
    answerByAddress({
      ok: false,
      status: 409,
      code: 'STALE_VERSION',
      message: 'This review changed.',
    });
    render(<ReviewsScreen />);
    await screen.findByText('River Race');
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(await screen.findByText('This review changed.')).toBeTruthy();
    expect(screen.getByText('River Race')).toBeTruthy();
  });
});
