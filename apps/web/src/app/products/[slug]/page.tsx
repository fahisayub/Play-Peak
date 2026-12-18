import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Container } from '@/components/container';
import { JsonLd } from '@/components/json-ld';
import { fetchProduct } from '@/features/catalogue/catalogue-api';
import { factsLine } from '@/features/catalogue/catalogue-format';
import { Breadcrumbs } from '@/features/catalogue/breadcrumbs';
import { ProductDetails } from '@/features/catalogue/product-details';
import { ProductGallery } from '@/features/catalogue/product-gallery';
import { productJsonLd } from '@/features/catalogue/product-json-ld';
import { ProductReviews } from '@/features/catalogue/product-reviews';
import { pageMetadata } from '@/lib/seo/page-metadata';
import { breadcrumbJsonLd, type Crumb } from '@/lib/seo/structured-data';

type Props = { params: Promise<{ slug: string }> };

/** Description: the facts, then the start of the written description (docs/SEO.md section 3). */
function describe(product: NonNullable<Awaited<ReturnType<typeof fetchProduct>>>): string {
  const facts = factsLine(product);
  return `${facts}. ${product.description}`.slice(0, 155).trimEnd();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await fetchProduct((await params).slug);
  if (!product) return {};
  const first = product.images[0];
  return pageMetadata({
    title: `${product.name}, ages ${product.boxAge}+`,
    description: describe(product),
    path: `/products/${product.slug}`,
    ...(first ? { image: { url: first.url, alt: first.alt } } : {}),
  });
}

/**
 * Unknown and archived products are a real 404, decided before anything streams: no `loading.tsx` sits above
 * this page and the product is read first (docs/SEO.md section 7).
 */
export default async function ProductPage({ params }: Props) {
  const product = await fetchProduct((await params).slug);
  if (!product) notFound();
  const crumbs: Crumb[] = [
    { name: 'Home', path: '/' },
    { name: product.category.name, path: `/category/${product.category.slug}` },
    { name: product.name, path: `/products/${product.slug}` },
  ];
  return (
    <Container className="py-6 md:py-8">
      <JsonLd data={productJsonLd(product)} />
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      <Breadcrumbs crumbs={crumbs} />
      <div className="grid gap-4 md:grid-cols-2 md:items-start md:gap-12">
        <ProductGallery pictures={product.images} name={product.name} />
        <ProductDetails product={product} />
      </div>
      <ProductReviews product={product} />
    </Container>
  );
}
