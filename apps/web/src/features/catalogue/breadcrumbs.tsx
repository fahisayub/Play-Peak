import Link from 'next/link';
import { cn } from '@/lib/utils';
import type { Crumb } from '@/lib/seo/structured-data';

/**
 * Home, the category, then the product. The last one is the page you are on, so it is not a link. On a phone it
 * is left out (the page title is right below), which keeps the price and stage above the pinned button.
 */
export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4">
      <ol className="flex flex-wrap gap-x-4">
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={crumb.path} className={cn('flex items-center gap-4', last && 'max-md:hidden')}>
              {last ? (
                <span aria-current="page" className="min-h-11 content-center text-ink-soft">
                  {crumb.name}
                </span>
              ) : (
                <Link href={crumb.path} className="inline-flex min-h-11 items-center">
                  {crumb.name}
                </Link>
              )}
              {last ? null : (
                <span
                  aria-hidden="true"
                  className={cn('text-ink-soft', index === crumbs.length - 2 && 'max-md:hidden')}
                >
                  /
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
