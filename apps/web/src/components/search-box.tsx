'use client';

import { Search } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { TEXT_LIMITS } from '@playpeak/shared';
import { Input } from '@/components/ui/input';

const DEBOUNCE_MS = 350;

const onListPage = (pathname: string): boolean =>
  pathname === '/products' || pathname.startsWith('/category/');

function SearchField({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQuery = params.get('q') ?? '';
  const [value, setValue] = useState(urlQuery);
  const lastPushed = useRef(urlQuery);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The address changed from elsewhere (a chip removed, "Clear all"): show it.
  useEffect(() => {
    if (urlQuery !== lastPushed.current) {
      lastPushed.current = urlQuery;
      setValue(urlQuery);
    }
  }, [urlQuery]);

  useEffect(() => () => clearTimeout(timer.current), []);

  /** On a list page the results follow the typing, and the text is held in the address (CAT-2). */
  function type(text: string) {
    setValue(text);
    if (!onListPage(pathname)) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (text.trim()) next.set('q', text.trim());
      else next.delete('q');
      next.delete('page');
      lastPushed.current = text.trim();
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }, DEBOUNCE_MS);
  }

  return (
    <form
      action="/products"
      role="search"
      className={className}
      onSubmit={(event) => onListPage(pathname) && event.preventDefault()}
    >
      <label htmlFor="site-search" className="sr-only">
        Search games
      </label>
      <div className="relative">
        <Input
          id="site-search"
          type="search"
          name="q"
          value={value}
          onChange={(event) => type(event.target.value)}
          maxLength={TEXT_LIMITS.searchQuery}
          placeholder="Search games"
          className="pr-12 focus-visible:border-ink focus-visible:outline-none"
          autoComplete="off"
        />
        <button
          type="submit"
          aria-label="Search"
          className="absolute right-0 top-0 grid size-[52px] place-items-center rounded-field text-ink-soft hover:text-ink"
        >
          <Search className="size-5" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}

/**
 * The header search. It is a plain GET form, so it works before scripts load. On a list page it also
 * searches as you type, after a short pause, and keeps the words in the address.
 */
export function SearchBox({ className }: { className?: string }) {
  return (
    <Suspense
      fallback={
        <div className={className} aria-hidden="true">
          <div className="h-[52px] rounded-field border-[1.5px] border-input bg-card" />
        </div>
      }
    >
      <SearchField className={className} />
    </Suspense>
  );
}
