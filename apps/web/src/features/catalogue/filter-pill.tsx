import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface FilterPillProps {
  href: string;
  active: boolean;
  children: ReactNode;
}

/**
 * A choice in the filter panel. It is a link, so it works without scripts, the back button works and the
 * choice sits in the address. Choosing the chosen one again clears it (the caller gives that address).
 */
export function FilterPill({ href, active, children }: FilterPillProps) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? 'true' : undefined}
      className={cn(
        'inline-flex min-h-11 items-center rounded-full border-[1.5px] px-3.5 text-[0.9375rem] font-semibold no-underline',
        active
          ? 'border-ink bg-ink text-paper'
          : 'border-ink-soft bg-card text-ink hover:bg-paper-2',
      )}
    >
      {children}
    </Link>
  );
}
