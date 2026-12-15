import Link from 'next/link';
import { cn } from '@/lib/utils';

/** The wordmark: a peak mark and the name. `tone` picks the colours for a light or dark band. */
export function Logo({
  tone = 'light',
  className,
}: {
  tone?: 'light' | 'dark';
  className?: string;
}) {
  return (
    <Link
      href="/"
      className={cn(
        'inline-flex min-h-[44px] items-center gap-2 font-heading text-2xl font-bold no-underline',
        tone === 'light' ? 'text-ink' : 'text-paper',
        className,
      )}
    >
      <svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
        <path
          d="M1 29 13 7l5 9 4-6 11 19z"
          className={tone === 'light' ? 'fill-ink' : 'fill-paper'}
        />
        <path d="M13 7l5 9-3-1-2 3-2-3-3 1z" className="fill-yellow" />
      </svg>
      Play Peak
    </Link>
  );
}
