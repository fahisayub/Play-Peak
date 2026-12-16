// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PageLoading } from './page-loading';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('page loading', () => {
  it('announces loading, and explains the wait only after a few seconds', () => {
    render(<PageLoading />);
    expect(screen.getByRole('status').textContent).toContain('Loading');
    expect(screen.queryByText(/waking up/)).toBeNull();
    act(() => void vi.advanceTimersByTime(6100));
    expect(screen.getByText(/waking up/)).toBeTruthy();
  });
});
