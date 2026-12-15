import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { listHref } from './list-address';
import { withChange, type ListFilters } from './list-filters';
import { cn } from '@/lib/utils';

/** Up to 7 slots: the first page, the last, the ones around the current page, and "…" in the gaps. */
export function pageWindow(page: number, count: number): (number | 'gap')[] {
  if (count <= 7) return Array.from({ length: count }, (_, index) => index + 1);
  const wanted = new Set([1, count, page - 1, page, page + 1]);
  const pages = [...wanted].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b);
  const slots: (number | 'gap')[] = [];
  for (const [index, current] of pages.entries()) {
    const previous = pages[index - 1];
    if (previous !== undefined && current - previous > 1) slots.push('gap');
    slots.push(current);
  }
  return slots;
}

const item =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-field px-3 font-semibold no-underline';

interface PaginationProps {
  basePath: string;
  filters: ListFilters;
  pageCount: number;
}

/** Plain links, so every page can be crawled and the filters are kept (CAT-3). */
export function Pagination({ basePath, filters, pageCount }: PaginationProps) {
  if (pageCount <= 1) return null;
  const hrefFor = (page: number) => listHref(basePath, withChange(filters, { page }));
  return (
    <nav aria-label="Pages" className="mt-8 flex flex-wrap items-center justify-center gap-2">
      {filters.page > 1 ? (
        <Link
          href={hrefFor(filters.page - 1)}
          rel="prev"
          className={cn(item, 'gap-1 text-ink hover:bg-paper-2')}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
          Previous
        </Link>
      ) : null}
      {pageWindow(filters.page, pageCount).map((slot, index) =>
        slot === 'gap' ? (
          <span key={`gap-${index}`} className="px-1 text-ink-soft" aria-hidden="true">
            …
          </span>
        ) : (
          <Link
            key={slot}
            href={hrefFor(slot)}
            aria-label={`Page ${slot}`}
            aria-current={slot === filters.page ? 'page' : undefined}
            className={cn(
              item,
              slot === filters.page ? 'bg-ink text-paper' : 'text-ink hover:bg-paper-2',
            )}
          >
            {slot}
          </Link>
        ),
      )}
      {filters.page < pageCount ? (
        <Link
          href={hrefFor(filters.page + 1)}
          rel="next"
          className={cn(item, 'gap-1 text-ink hover:bg-paper-2')}
        >
          Next
          <ChevronRight className="size-5" aria-hidden="true" />
        </Link>
      ) : null}
    </nav>
  );
}
