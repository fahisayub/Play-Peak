'use client';

import { useRouter } from 'next/navigation';
import { InlineError } from '@/components/inline-error';

/** The list could not be loaded: a short message and "Retry" that asks the server again. */
export function ResultsError() {
  const router = useRouter();
  return (
    <InlineError
      message="We couldn't load the games. Please try again."
      onRetry={() => router.refresh()}
    />
  );
}
