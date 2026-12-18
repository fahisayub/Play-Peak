import { absoluteUrl } from '@/lib/seo/site';
import type { ProductDetailData } from './catalogue-types';

/**
 * The Product description for search engines (docs/SEO.md section 6). Every value matches what the page shows.
 * `aggregateRating` appears only when there is a published review, and shipping or return details are
 * left out until real policies exist.
 */
export function productJsonLd(product: ProductDetailData) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.images.map((image) => image.url),
    sku: product.sku,
    ...(product.gtin ? { gtin: product.gtin } : {}),
    brand: { '@type': 'Brand', name: product.brand },
    ...(product.countryOfOrigin ? { countryOfOrigin: product.countryOfOrigin } : {}),
    audience: { '@type': 'PeopleAudience', suggestedMinAge: product.boxAge },
    ...(product.ratingAverage !== null && product.ratingCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.ratingAverage,
            reviewCount: product.ratingCount,
          },
        }
      : {}),
    offers: {
      '@type': 'Offer',
      url: absoluteUrl(`/products/${product.slug}`),
      price: (product.priceMinor / 100).toFixed(2),
      priceCurrency: product.currency,
      availability: product.inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  };
}
