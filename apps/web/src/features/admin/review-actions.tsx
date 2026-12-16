'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { InlineError } from '@/components/inline-error';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminReview } from './admin-types';

/** "Publish" and "Reject"; "Reject" again takes a published one down. A changed review is refused (REV-3). */
export function ReviewActions({
  review,
  onChanged,
}: {
  review: AdminReview;
  onChanged: (next: AdminReview) => void;
}) {
  const [busy, setBusy] = useState<'published' | 'rejected' | null>(null);
  const [error, setError] = useState<string>();

  async function decide(status: 'published' | 'rejected') {
    setBusy(status);
    const result = await apiRequest<AdminReview>('PATCH', `/api/v1/admin/reviews/${review.id}`, {
      status,
      version: review.version,
    });
    setBusy(null);
    if (!result.ok) return setError(result.message);
    toast(status === 'published' ? 'Review published.' : 'Review not published.');
    onChanged(result.data);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {review.status !== 'published' ? (
          <Button
            type="button"
            size="small"
            variant="primary"
            loading={busy === 'published'}
            onClick={() => decide('published')}
          >
            Publish
          </Button>
        ) : null}
        {review.status !== 'rejected' ? (
          <Button
            type="button"
            size="small"
            variant="destructive"
            loading={busy === 'rejected'}
            onClick={() => decide('rejected')}
          >
            Reject
          </Button>
        ) : null}
      </div>
      {error ? <InlineError message={error} /> : null}
    </div>
  );
}
