import { fetchProducts } from './catalogue-api';
import { EmptyResults } from './empty-results';
import { listHref } from './list-address';
import type { ListFilters } from './list-filters';
import { Pagination } from './pagination';
import { ProductGrid } from './product-grid';
import { ResultsError } from './results-error';
import { EmptyState } from '@/components/empty-state';

interface ResultsProps {
  basePath: string;
  filters: ListFilters;
}

/** The count, the grid and the pages. Loading is the skeleton shown by the page's Suspense boundary. */
export async function Results({ basePath, filters }: ResultsProps) {
  const found = await fetchProducts(filters).catch(() => null);
  if (!found) return <ResultsError />;
  const { items, meta } = found;
  if (items.length === 0 && meta.total > 0) {
    return (
      <EmptyState
        message="That page does not exist."
        action={{ label: 'Back to page 1', href: listHref(basePath, { ...filters, page: 1 }) }}
      />
    );
  }
  if (items.length === 0) return <EmptyResults basePath={basePath} filters={filters} />;
  return (
    <div>
      <p role="status" className="mb-4 text-ink-soft">
        {meta.total} {meta.total === 1 ? 'game' : 'games'}
      </p>
      <ProductGrid products={items} priorityCount={4} className="xl:grid-cols-3" />
      <Pagination basePath={basePath} filters={filters} pageCount={meta.pageCount} />
    </div>
  );
}
