import type { ReactNode } from 'react';
import { InlineError } from '@/components/inline-error';
import { Skeleton } from '@/components/ui/skeleton';

interface ListStatusProps {
  error: string | null;
  loading: boolean;
  count: number;
  onRetry: () => void;
  /** Shown when the list loaded and has no rows. */
  empty: ReactNode;
}

/** What sits above an admin list while it has nothing to show: the error with "Retry", a skeleton, or "empty". */
export function ListStatus({ error, loading, count, onRetry, empty }: ListStatusProps) {
  if (error) return <InlineError message={error} onRetry={onRetry} />;
  if (loading && count === 0) return <Skeleton className="h-40" />;
  if (!loading && count === 0) return <>{empty}</>;
  return null;
}
