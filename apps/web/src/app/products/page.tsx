import type { Metadata } from 'next';
import { hasAnyFilter, parseFilters, type RawParams } from '@/features/catalogue/list-filters';
import { listHref } from '@/features/catalogue/list-address';
import { ProductListPage } from '@/features/catalogue/product-list-page';
import { pageMetadata, titleWithPage } from '@/lib/seo/page-metadata';

const TITLE = 'All toys and board games';
const DESCRIPTION =
  'Every toy, puzzle and game in the shop. Narrow it by age, players, category or price.';

type Props = { searchParams: Promise<RawParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const filters = parseFilters(await searchParams);
  // A filtered address points at the plain list; only the page number is part of the canonical (docs/SEO.md section 4).
  const path = hasAnyFilter(filters) ? '/products' : listHref('/products', { page: filters.page });
  return pageMetadata({
    title: titleWithPage(TITLE, filters.page),
    description: DESCRIPTION,
    path,
  });
}

export default async function ProductsPage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  return (
    <ProductListPage
      basePath="/products"
      filters={filters}
      title="All games and toys"
      description={DESCRIPTION}
    />
  );
}
