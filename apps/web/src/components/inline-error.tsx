'use client';

import { Button } from '@/components/ui/button';

interface InlineErrorProps {
  message?: string;
  onRetry?: () => void;
}

/** A short message and "Retry" (docs/SCREENS.md section 4, Error). */
export function InlineError({
  message = 'Something went wrong. Please try again.',
  onRetry,
}: InlineErrorProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-4 rounded-field border border-rule bg-pink-tint p-4"
    >
      <p className="flex-1">{message}</p>
      {onRetry ? (
        <Button type="button" size="small" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
