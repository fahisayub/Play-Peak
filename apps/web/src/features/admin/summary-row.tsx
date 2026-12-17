'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { formatDate } from '@playpeak/shared';
import { InlineError } from '@/components/inline-error';
import { Button } from '@/components/ui/button';
import { SummaryTags } from '@/features/catalogue/summary-tags';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminSummary } from './admin-types';
import { FAILURE_WORDS, summaryState } from './summary-labels';

/** One game's summary: what it says, whether shoppers see it, and Hide or Show and Regenerate (SUM-11). */
export function SummaryRow({
  item,
  enabled,
  onChanged,
}: {
  item: AdminSummary;
  enabled: boolean;
  onChanged: (next: AdminSummary) => void;
}) {
  const [busy, setBusy] = useState<'hide' | 'again' | null>(null);
  const [error, setError] = useState<string>();

  async function toggle() {
    setBusy('hide');
    const result = await apiRequest<AdminSummary>(
      'PATCH',
      `/api/v1/admin/review-summaries/${item.productId}`,
      {
        hidden: !item.hidden,
      },
    );
    setBusy(null);
    if (!result.ok) return setError(result.message);
    setError(undefined);
    toast(result.data.hidden ? 'Summary hidden.' : 'Summary shown.');
    onChanged(result.data);
  }

  async function again() {
    setBusy('again');
    const result = await apiRequest<{ outcome: string; item: AdminSummary }>(
      'POST',
      `/api/v1/admin/review-summaries/${item.productId}/regenerate`,
    );
    setBusy(null);
    if (!result.ok) return setError(result.message);
    setError(undefined);
    toast(
      result.data.outcome === 'ready'
        ? 'Summary rewritten.'
        : 'The summary could not be rewritten.',
    );
    onChanged(result.data.item);
  }

  return (
    <li className="flex flex-col gap-3 rounded-card border border-rule bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-heading text-xl font-bold">{item.productName}</p>
        <p className="text-[0.9375rem] text-ink-soft">{summaryState(item)}</p>
      </div>
      {item.summary ? (
        <>
          <p>{item.summary.text}</p>
          <SummaryTags tags={item.summary.tags} label="Tags" />
          <p className="text-[0.9375rem] text-ink-soft">
            Based on {item.summary.reviewCount} reviews, written{' '}
            {formatDate(item.summary.updatedAt, { withTime: true })} by {item.model}.
          </p>
        </>
      ) : null}
      {item.lastFailure ? (
        <p className="text-[0.9375rem] text-ink-soft">
          Last try failed: {FAILURE_WORDS[item.lastFailure] ?? 'It did not work.'}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          size="small"
          variant="secondary"
          loading={busy === 'hide'}
          onClick={toggle}
        >
          {item.hidden ? 'Show' : 'Hide'}
        </Button>
        <Button
          type="button"
          size="small"
          variant="secondary"
          disabled={!enabled}
          loading={busy === 'again'}
          onClick={again}
        >
          Regenerate
        </Button>
      </div>
      {error ? <InlineError message={error} /> : null}
    </li>
  );
}
