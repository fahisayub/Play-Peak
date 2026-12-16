// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { YourReview } from './your-review';

const apiRequest = vi.fn();
const session = vi.fn();
vi.mock('@/lib/api/browser-request', () => ({ apiRequest: (...a: unknown[]) => apiRequest(...a) }));
vi.mock('@/features/auth/use-session', () => ({ useSession: () => session() }));
vi.mock('sonner', () => ({ toast: vi.fn() }));

const signedIn = {
  status: 'signed-in',
  user: { id: 'u', name: 'A', email: 'a@x.com', role: 'shopper' },
};
const LINE = 'You can review this once it has been delivered to you.';

beforeEach(() => {
  apiRequest.mockReset();
  session.mockReset();
});
afterEach(cleanup);

describe('your review', () => {
  it('shows the single line to a visitor and does not ask the API', () => {
    session.mockReturnValue({ status: 'signed-out' });
    render(<YourReview productId="p1" productName="River Race" />);
    expect(screen.getByText(LINE)).toBeTruthy();
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it('shows the single line when the order is not delivered', async () => {
    session.mockReturnValue(signedIn);
    apiRequest.mockResolvedValue({ ok: true, data: { canReview: false, review: null } });
    render(<YourReview productId="p1" productName="River Race" />);
    expect(await screen.findByText(LINE)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send review' })).toBeNull();
  });

  it('asks for stars first, then sends the review and shows it waiting to be checked', async () => {
    session.mockReturnValue(signedIn);
    apiRequest
      .mockResolvedValueOnce({ ok: true, data: { canReview: true, review: null } })
      .mockResolvedValueOnce({ ok: true, data: { rating: 4, title: 'Fun', status: 'pending' } });
    render(<YourReview productId="p1" productName="River Race" />);
    await screen.findByRole('button', { name: 'Send review' });
    await userEvent.click(screen.getByRole('button', { name: 'Send review' }));
    expect(apiRequest).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByLabelText('4 stars'));
    await userEvent.type(screen.getByLabelText('Title (optional)'), 'Fun');
    await userEvent.click(screen.getByRole('button', { name: 'Send review' }));
    await waitFor(() => expect(screen.getByText(/Waiting to be checked/)).toBeTruthy());
    expect(apiRequest.mock.calls[1]).toEqual([
      'PUT',
      '/api/v1/reviews/mine/p1',
      expect.objectContaining({ rating: 4, title: 'Fun' }),
    ]);
  });

  it('shows an existing review with its state and lets the shopper delete it after a confirm', async () => {
    session.mockReturnValue(signedIn);
    apiRequest
      .mockResolvedValueOnce({
        ok: true,
        data: { canReview: true, review: { rating: 5, status: 'published' } },
      })
      .mockResolvedValueOnce({ ok: true, data: { outcome: 'deleted' } });
    render(<YourReview productId="p1" productName="River Race" />);
    expect(await screen.findByText('Published.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }),
    );
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send review' })).toBeTruthy());
    expect(apiRequest.mock.calls[1]?.[0]).toBe('DELETE');
  });
});
