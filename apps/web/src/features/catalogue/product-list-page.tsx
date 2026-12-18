import { Suspense } from 'react';
import { BUNDLE_DEAL } from '@playpeak/shared';
import { Container } from '@/components/container';
import { CategoryOffer } from '@/features/deal/category-offer';
import { JsonLd } from '@/components/json-ld';
import { breadcrumbJsonLd } from '@/lib/seo/structured-data';
import { fetchCategories } from './catalogue-api';
import type { CategoryData } from './catalogue-types';
import { ActiveFilters } from './active-filters';
import { FilterPanel } from './filter-panel';
import { FilterSheet } from './filter-sheet';
import { filterChips } from './list-chips';
import { toAddressQuery, type ListFilters } from './list-filters';
import { GridSkeleton } from './product-grid';
import { Results } from './results';

interface ProductListPageProps {
  basePath: string;
  filters: ListFilters;
  title: string;
  description: string;
  /** Set on `/category/[slug]`, where the category is the page rather than a filter. */
  category?: CategoryData;
}

/** The list page for `/products` and `/category/[slug]`: heading, chips, filters, results (docs/SCREENS.md section 5). */
export async function ProductListPage({
  basePath,
  filters,
  title,
  description,
  category,
}: ProductListPageProps) {
  const categories = await fetchCategories().catch(() => []);
  const names = new Map(categories.map((item) => [item.slug, item.name]));
  const chips = filterChips(filters, names, Boolean(category));
  const apiFilters = category ? { ...filters, category: category.slug } : filters;
  const panel = (idPrefix: string) => (
    <FilterPanel
      basePath={basePath}
      filters={filters}
      categories={categories}
      onCategoryPage={Boolean(category)}
      idPrefix={idPrefix}
    />
  );
  return (
    <Container className="py-8 md:py-10">
      {category ? (
        <JsonLd
          data={breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: category.name, path: basePath },
          ])}
        />
      ) : null}
      <h1>{title}</h1>
      <p className="mt-2 max-w-[60ch] text-ink-soft">{description}</p>
      {category?.slug === BUNDLE_DEAL.categorySlug ? <CategoryOffer /> : null}
      <div className="mt-4 lg:hidden">
        <FilterSheet activeCount={chips.length}>{panel('sheet')}</FilterSheet>
      </div>
      <ActiveFilters chips={chips} basePath={basePath} />
      <div className="mt-6 grid gap-8 lg:grid-cols-[232px_minmax(0,1fr)]">
        <aside aria-label="Filters" className="hidden self-start lg:block">
          {panel('side')}
        </aside>
        <div className="min-w-0">
          {/* Keyed by the filters, so a change shows the skeleton and the new cards rise in. */}
          <Suspense
            key={toAddressQuery(filters)}
            fallback={<GridSkeleton className="xl:grid-cols-3" />}
          >
            <Results basePath={basePath} filters={apiFilters} />
          </Suspense>
        </div>
      </div>
    </Container>
  );
}
