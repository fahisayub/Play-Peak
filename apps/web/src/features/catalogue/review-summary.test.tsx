// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReviewSummaryView } from '@playpeak/shared';
import { ReviewSummary } from './review-summary';
import { readSummary } from './read-summary';

const publicFetch = vi.fn();
vi.mock('@/lib/api/public-fetch', () => ({ publicFetch: (...a: unknown[]) => publicFetch(...a) }));

afterEach(() => {
  cleanup();
  publicFetch.mockReset();
});

const SUMMARY: ReviewSummaryView = {
  text: 'Children love this one. Several buyers say it feels solid.',
  tags: [
    { aspect: 'fun', value: 'high', label: 'Fun: high', tone: 'good' },
    { aspect: 'rules', value: 'confusing', label: 'Rules: confusing', tone: 'watch' },
  ],
  reviewCount: 5,
  updatedAt: '2026-12-17T10:00:00.000Z',
};

describe('Customers say', () => {
  it('shows the words, the tags and the honest label with the number of reviews and the date', () => {
    render(<ReviewSummary summary={SUMMARY} />);
    expect(screen.getByRole('heading', { name: 'Customers say' })).toBeTruthy();
    expect(screen.getByText(SUMMARY.text)).toBeTruthy();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Fun: high',
      'Rules: confusing',
    ]);
    const label = document.body.textContent ?? '';
    expect(label).toContain('AI-generated from customer reviews.');
    expect(label).toContain('Based on 5 reviews');
    expect(label).toMatch(/updated 17 Dec 2026/);
  });

  it('is a labelled region and hides its icons from screen readers', () => {
    render(<ReviewSummary summary={SUMMARY} />);
    expect(screen.getByRole('region', { name: 'Customers say' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'What reviewers mention' })).toBeTruthy();
    for (const icon of document.querySelectorAll('svg'))
      expect(icon.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows text without tags when none qualified', () => {
    render(<ReviewSummary summary={{ ...SUMMARY, tags: [] }} />);
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('shows markup in the text as plain text, never as HTML', () => {
    render(<ReviewSummary summary={{ ...SUMMARY, text: '<img src=x onerror=alert(1)> Fun.' }} />);
    expect(document.querySelector('img')).toBeNull();
    expect(document.body.textContent).toContain('<img src=x');
  });
});

describe('reading the summary', () => {
  const answer = (body: unknown, ok = true) =>
    publicFetch.mockResolvedValue({ ok, json: async () => body });

  it('returns the stored summary', async () => {
    answer({ data: SUMMARY });
    expect(await readSummary('dig-up')).toEqual(SUMMARY);
    expect(publicFetch.mock.calls[0]?.[0]).toBe('/api/v1/products/dig-up/review-summary');
  });

  it.each([
    ['no summary', { data: null }, true],
    ['a server error', {}, false],
    ['something that is not a summary', { data: { text: 5 } }, true],
  ])('returns null for %s, so the page is as it was before', async (_name, body, ok) => {
    answer(body, ok);
    expect(await readSummary('dig-up')).toBeNull();
  });

  it('returns null when the shop cannot be reached', async () => {
    publicFetch.mockRejectedValue(new Error('down'));
    expect(await readSummary('dig-up')).toBeNull();
  });
});
