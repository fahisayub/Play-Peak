import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { fetchClosest } from './catalogue-api';
import type { ProductCardData } from './catalogue-types';
import type { ListFilters } from './list-filters';
import { ProductGrid } from './product-grid';

function Suggestions({ heading, products }: { heading: string; products: ProductCardData[] }) {
  if (products.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-4">{heading}</h2>
      <ProductGrid products={products} className="xl:grid-cols-3" />
    </section>
  );
}

/**
 * No game fits every filter. Say so in plain words, offer "Clear filters", then show the closest games
 * under the headings that apply, so the shopper is never left with a blank page (Q43).
 */
export async function EmptyResults({
  basePath,
  filters,
}: {
  basePath: string;
  filters: ListFilters;
}) {
  const closest = await fetchClosest(filters).catch(() => null);
  return (
    <div>
      <div className="flex flex-col items-start gap-5 rounded-card bg-card p-6 shadow-card md:p-10">
        <p className="font-heading text-2xl font-semibold">
          We don&apos;t have a game for exactly this yet.
        </p>
        <Button asChild variant="secondary">
          <Link href={basePath} scroll={false}>
            Clear filters
          </Link>
        </Button>
      </div>
      <Suggestions
        heading="For this age, with fewer players"
        products={closest?.fewerPlayers ?? []}
      />
      <Suggestions
        heading="For this many players, made for older children"
        products={closest?.olderChildren ?? []}
      />
    </div>
  );
}
