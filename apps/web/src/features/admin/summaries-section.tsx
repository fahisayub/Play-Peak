'use client';

import { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminSummary } from './admin-types';
import { ListStatus } from './list-status';
import { SummaryRow } from './summary-row';

interface Loaded {
  enabled: boolean;
  items: AdminSummary[];
}

/** The "Customers say" summaries under the reviews: the team can hide a wrong one or ask for a new one. */
export function SummariesSection() {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await apiRequest<Loaded>('GET', '/api/v1/admin/review-summaries');
    if (!result.ok) return setError(result.message);
    setError(null);
    setData(result.data);
  }, []);
  useEffect(() => void load(), [load]);

  const replace = (next: AdminSummary) =>
    setData((now) =>
      now
        ? { ...now, items: now.items.map((i) => (i.productId === next.productId ? next : i)) }
        : now,
    );

  return (
    <section
      aria-labelledby="summaries-heading"
      className="flex flex-col gap-4 border-t border-rule pt-6"
    >
      <h2 id="summaries-heading">Customers say</h2>
      <p className="text-ink-soft">
        A short summary written by AI for games with 3 or more reviews with words. Hide one that is
        wrong. Words cannot be edited.
      </p>
      {data && !data.enabled ? (
        <p>
          Summaries are switched off: no AI key is set. The ones already written are still shown.
        </p>
      ) : null}
      <ListStatus
        error={error}
        loading={!data && !error}
        count={data?.items.length ?? 0}
        onRetry={load}
        empty={<EmptyState message="No summaries yet." />}
      />
      <ul className="flex flex-col gap-3">
        {data?.items.map((item) => (
          <SummaryRow key={item.productId} item={item} enabled={data.enabled} onChanged={replace} />
        ))}
      </ul>
    </section>
  );
}
