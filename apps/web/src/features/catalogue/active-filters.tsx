import { X } from 'lucide-react';
import Link from 'next/link';
import { listHref } from './list-address';
import type { FilterChip } from './list-chips';

/** One removable chip per active filter, and "Clear all" when there is more than one (CAT-3). */
export function ActiveFilters({ chips, basePath }: { chips: FilterChip[]; basePath: string }) {
  if (chips.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-wrap items-center gap-2" aria-label="Chosen filters">
      {chips.map((chip) => (
        <li key={chip.key}>
          <Link
            href={listHref(basePath, chip.without)}
            scroll={false}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-rule bg-paper-2 px-3.5 text-[0.9375rem] font-semibold text-ink no-underline hover:bg-card"
          >
            {chip.label}
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">Remove this filter</span>
          </Link>
        </li>
      ))}
      <li>
        <Link
          href={basePath}
          scroll={false}
          className="inline-flex min-h-11 items-center px-2 font-semibold"
        >
          Clear all
        </Link>
      </li>
    </ul>
  );
}
