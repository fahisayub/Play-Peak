import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { fetchCategories } from '@/features/catalogue/catalogue-api';
import { hasAnyFilter, parseFilters, type RawParams } from '@/features/catalogue/list-filters';
import { listHref } from '@/features/catalogue/list-address';
import { ProductListPage } from '@/features/catalogue/product-list-page';
import { pageMetadata, titleWithPage } from '@/lib/seo/page-metadata';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<RawParams> };

const findCategory = async (slug: string) =>
  (await fetchCategories()).find((category) => category.slug === slug);

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) return {};
  const filters = parseFilters(await searchParams);
  const base = `/category/${category.slug}`;
  const path = hasAnyFilter(filters) ? base : listHref(base, { page: filters.page });
  return pageMetadata({
    title: titleWithPage(`${category.name} for every age`, filters.page),
    description: category.description,
    path,
  });
}

/**
 * An unknown category is a real 404, decided before anything streams: no `loading.tsx` wraps this page and the
 * check comes first (docs/SEO.md section 7).
 */
export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) notFound();
  const filters = parseFilters(await searchParams);
  return (
    <ProductListPage
      basePath={`/category/${category.slug}`}
      filters={filters}
      title={category.name}
      description={category.description}
      category={category}
    />
  );
}
