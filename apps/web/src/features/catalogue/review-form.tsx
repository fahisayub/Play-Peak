'use client';

import { useState, type FormEvent } from 'react';
import { FormField } from '@/components/form-field';
import { InlineError } from '@/components/inline-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/api/browser-request';
import type { MyReview } from './review-types';
import { checkReview } from './review-check';
import { StarsInput } from './stars-input';

interface ReviewFormProps {
  productId: string;
  review: MyReview | null;
  onSaved: (review: MyReview) => void;
  onCancel?: () => void;
}

const startingValues = (review: MyReview | null) => ({
  rating: review?.rating ?? 0,
  title: review?.title ?? '',
  body: review?.body ?? '',
});

/** 1 to 5 stars, an optional title and text, and "Send review". Editing hides it until it is checked again. */
export function ReviewForm({ productId, review, onSaved, onCancel }: ReviewFormProps) {
  const start = startingValues(review);
  const [rating, setRating] = useState(start.rating);
  const [title, setTitle] = useState(start.title);
  const [body, setBody] = useState(start.body);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const checked = checkReview({ rating, title, body });
    if (!checked.data) return setErrors(checked.errors);
    setBusy(true);
    const result = await apiRequest<MyReview>(
      'PUT',
      `/api/v1/reviews/mine/${productId}`,
      checked.data,
    );
    setBusy(false);
    if (!result.ok) {
      setErrors(result.fields ?? {});
      return setMessage(result.message);
    }
    onSaved(result.data);
  }

  return (
    <form onSubmit={submit} noValidate className="flex max-w-[640px] flex-col gap-4">
      <StarsInput value={rating} onChange={setRating} error={errors.rating} />
      <FormField label="Title (optional)" {...(errors.title ? { error: errors.title } : {})}>
        {(c) => <Input {...c} value={title} onChange={(e) => setTitle(e.target.value)} />}
      </FormField>
      <FormField label="Your review (optional)" {...(errors.body ? { error: errors.body } : {})}>
        {(c) => <Textarea {...c} rows={4} value={body} onChange={(e) => setBody(e.target.value)} />}
      </FormField>
      {message ? <InlineError message={message} /> : null}
      <div className="flex gap-3">
        <Button type="submit" variant="primary" loading={busy}>
          Send review
        </Button>
        {onCancel ? (
          <Button type="button" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
