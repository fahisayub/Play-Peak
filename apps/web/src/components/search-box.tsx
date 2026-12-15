import { Search } from 'lucide-react';
import { TEXT_LIMITS } from '@playpeak/shared';
import { Input } from '@/components/ui/input';

/** A plain GET form to the product list, so it works before any script runs. */
export function SearchBox({ className }: { className?: string }) {
  return (
    <form action="/products" role="search" className={className}>
      <label htmlFor="site-search" className="sr-only">
        Search games
      </label>
      <div className="relative">
        <Input
          id="site-search"
          type="search"
          name="q"
          maxLength={TEXT_LIMITS.searchQuery}
          placeholder="Search games"
          className="pr-12"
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
