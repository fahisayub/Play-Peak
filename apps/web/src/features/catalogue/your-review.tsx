'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { useSession } from '@/features/auth/use-session';
import { apiRequest } from '@/lib/api/browser-request';
import { ReviewForm } from './review-form';
import { MyReviewCard } from './my-review-card';
import type { MyReview, MyReviewState } from './review-types';

const LINE = 'You can review this once it has been delivered to you.';

/** The signed-in shopper's own review: the form once an order is delivered, then the review with its state. */
export function YourReview({ productId, productName }: { productId: string; productName: string }) {
  const session = useSession();
  const [state, setState] = useState<MyReviewState | null>(null);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const signedIn = session.status === 'signed-in';

  useEffect(() => {
    if (!signedIn) return;
    void apiRequest<MyReviewState>('GET', `/api/v1/reviews/mine/${productId}`).then(
      (result) => result.ok && setState(result.data),
    );
  }, [signedIn, productId]);

  if (session.status === 'loading') return null;
  if (!signedIn || !state) return <p className="text-ink-soft">{LINE}</p>;

  const saved = (review: MyReview) => {
    setState({ canReview: state.canReview, review });
    setEditing(false);
    toast("Thanks. Your review will appear once we've checked it.");
  };

  async function remove() {
    setBusy(true);
    const result = await apiRequest('DELETE', `/api/v1/reviews/mine/${productId}`);
    setBusy(false);
    setAsking(false);
    if (!result.ok) return void toast(result.message);
    setState((current) => current && { ...current, review: null });
    toast('Review deleted.');
  }

  if (!state.review && !state.canReview) return <p className="text-ink-soft">{LINE}</p>;
  if (!state.review || editing) {
    return (
      <div>
        <h3 className="mb-3 text-xl">
          {state.review ? 'Edit your review' : `Review ${productName}`}
        </h3>
        <ReviewForm
          productId={productId}
          review={state.review}
          onSaved={saved}
          {...(state.review ? { onCancel: () => setEditing(false) } : {})}
        />
      </div>
    );
  }
  return (
    <MyReviewCard
      review={state.review}
      onEdit={() => setEditing(true)}
      onDelete={() => setAsking(true)}
    >
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Delete your review?"
        description="It will be removed from the shop. This cannot be undone."
        confirmLabel="Delete"
        destructive
        busy={busy}
        onConfirm={remove}
      />
    </MyReviewCard>
  );
}
