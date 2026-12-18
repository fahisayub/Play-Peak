'use client';

import { useEffect, useState } from 'react';
import { Container } from '@/components/container';
import { Skeleton } from '@/components/ui/skeleton';

const SLOW_AFTER_MS = 6000;

/**
 * What a signed-in page shows while its data is read. After a few seconds it explains why it is slow, because
 * on the free hosting plan the shop sleeps when nobody visits and takes about a minute to wake (docs/OPERATIONS.md section 4).
 */
export function PageLoading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Container className="py-8 md:py-10">
      <div role="status" aria-live="polite" className="flex flex-col gap-4">
        <span className="sr-only">Loading</span>
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        {slow ? (
          <p>
            This is taking longer than usual. The shop may be waking up, which can take about a
            minute.
          </p>
        ) : null}
      </div>
    </Container>
  );
}
