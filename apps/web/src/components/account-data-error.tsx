'use client';

import { useRouter } from 'next/navigation';
import { InlineError } from '@/components/inline-error';

/** A signed-in page could not load its data: a short message and "Retry" that asks the server again. */
export function AccountDataError({ what }: { what: string }) {
  const router = useRouter();
  return (
    <InlineError
      message={`We couldn't load ${what}. Please try again.`}
      onRetry={() => router.refresh()}
    />
  );
}
