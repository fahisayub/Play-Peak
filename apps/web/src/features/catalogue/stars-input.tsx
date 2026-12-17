'use client';

import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Pick 1 to 5 stars. Each is a radio button of at least 44px, so it works with a keyboard and a thumb. */
export function StarsInput({
  value,
  onChange,
  error,
}: {
  value: number;
  onChange: (rating: number) => void;
  error?: string | undefined;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 font-semibold">Your rating</legend>
      <div className="flex" role="radiogroup" aria-label="Your rating">
        {[1, 2, 3, 4, 5].map((rating) => (
          <label key={rating} className="grid size-11 cursor-pointer place-items-center">
            <input
              type="radio"
              name="rating"
              value={rating}
              checked={value === rating}
              onChange={() => onChange(rating)}
              className="peer sr-only"
            />
            <Star
              className={cn(
                'size-7 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2',
                rating <= value ? 'fill-primary stroke-ink' : 'stroke-ink-soft',
              )}
              aria-hidden="true"
            />
            <span className="sr-only">{rating === 1 ? '1 star' : `${rating} stars`}</span>
          </label>
        ))}
      </div>
      {error ? <p className="text-[0.9375rem] text-red">{error}</p> : null}
    </fieldset>
  );
}
