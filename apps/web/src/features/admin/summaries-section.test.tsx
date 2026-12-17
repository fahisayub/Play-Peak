// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminSummary } from './admin-types';
import { SummariesSection } from './summaries-section';

const apiRequest = vi.fn();
vi.mock('@/lib/api/browser-request', () => ({ apiRequest: (...a: unknown[]) => apiRequest(...a) }));
vi.mock('sonner', () => ({ toast: vi.fn() }));

beforeEach(() => apiRequest.mockReset());
afterEach(cleanup);

const item = (over: Partial<AdminSummary> = {}): AdminSummary => ({
  productId: 'p1',
  productName: 'Dig Up',
  summary: {
    text: 'Children love this one. Several buyers say it feels solid.',
    tags: [{ aspect: 'fun', value: 'high', label: 'Fun: high', tone: 'good' }],
    reviewCount: 4,
    updatedAt: '2026-12-17T10:00:00.000Z',
  },
  model: 'gemini-3.5-flash-lite',
  hidden: false,
  stillValid: true,
  lastAttemptAt: '2026-12-17T10:00:00.000Z',
  lastFailure: null,
  ...over,
});

describe('summaries for the team', () => {
  it('shows each summary, who wrote it and whether shoppers see it', async () => {
    apiRequest.mockResolvedValue({ ok: true, data: { enabled: true, items: [item()] } });
    render(<SummariesSection />);
    expect(await screen.findByText('Dig Up')).toBeTruthy();
    expect(screen.getByText('Shown to shoppers.')).toBeTruthy();
    expect(document.body.textContent).toContain('by gemini-3.5-flash-lite');
    expect(document.body.textContent).toContain('Based on 4 reviews');
  });

  it('says why a summary is not shown, and what went wrong last time, in plain words', async () => {
    apiRequest.mockResolvedValue({
      ok: true,
      data: { enabled: true, items: [item({ stillValid: false, lastFailure: 'quota' })] },
    });
    render(<SummariesSection />);
    expect(await screen.findByText(/a review it used was removed or changed/)).toBeTruthy();
    expect(screen.getByText(/quota is used up/)).toBeTruthy();
  });

  it('hides a summary and shows the new state', async () => {
    apiRequest
      .mockResolvedValueOnce({ ok: true, data: { enabled: true, items: [item()] } })
      .mockResolvedValueOnce({ ok: true, data: item({ hidden: true }) });
    render(<SummariesSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Hide' }));
    expect(await screen.findByText('Hidden by the team. Shoppers do not see it.')).toBeTruthy();
    expect(apiRequest).toHaveBeenLastCalledWith('PATCH', '/api/v1/admin/review-summaries/p1', {
      hidden: true,
    });
    expect(screen.getByRole('button', { name: 'Show' })).toBeTruthy();
  });

  it('asks for a new one', async () => {
    apiRequest
      .mockResolvedValueOnce({ ok: true, data: { enabled: true, items: [item()] } })
      .mockResolvedValueOnce({
        ok: true,
        data: { outcome: 'ready', item: item({ lastFailure: null }) },
      });
    render(<SummariesSection />);
    fireEvent.click(await screen.findByRole('button', { name: 'Regenerate' }));
    await waitFor(() =>
      expect(apiRequest).toHaveBeenLastCalledWith(
        'POST',
        '/api/v1/admin/review-summaries/p1/regenerate',
      ),
    );
  });

  it('says summaries are off when no AI key is set, and does not offer Regenerate', async () => {
    apiRequest.mockResolvedValue({ ok: true, data: { enabled: false, items: [item()] } });
    render(<SummariesSection />);
    expect(await screen.findByText(/switched off: no AI key is set/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Regenerate' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('says so when there are none, and shows an error with a retry', async () => {
    apiRequest.mockResolvedValueOnce({ ok: false, message: 'Nope' });
    render(<SummariesSection />);
    expect(await screen.findByText('Nope')).toBeTruthy();
    apiRequest.mockResolvedValueOnce({ ok: true, data: { enabled: true, items: [] } });
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('No summaries yet.')).toBeTruthy();
  });
});
