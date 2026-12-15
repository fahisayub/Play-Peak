import { describe, expect, it } from 'vitest';
import { productJsonLd } from '@/features/catalogue/product-json-ld';
import type { ProductDetailData } from '@/features/catalogue/catalogue-types';
import { pageMetadata, titleWithPage } from './page-metadata';
import { breadcrumbJsonLd, safeJson, websiteJsonLd } from './structured-data';

const product: ProductDetailData = {
  id: '1',
  slug: 'river-race',
  name: 'River Race',
  priceMinor: 69900,
  currency: 'INR',
  imageUrl: 'http://x/a.jpg',
  minAge: 5,
  minPlayers: 2,
  maxPlayers: 4,
  playTimeMin: 20,
  playTimeMax: 30,
  hasSmallParts: true,
  inStock: true,
  ratingAverage: null,
  ratingCount: 0,
  updatedAt: '2026-12-15T00:00:00.000Z',
  description: 'Race down the river.',
  brand: 'Maker',
  sku: 'PP-RR-001',
  countryOfOrigin: 'IN',
  boxAge: 4,
  images: [
    { url: 'http://x/a.jpg', alt: 'River Race, box' },
    { url: 'http://x/b.jpg', alt: 'River Race, board' },
  ],
  stock: 9,
  category: { name: 'Board games', slug: 'board-games' },
};

describe('structured data', () => {
  it('escapes "<" so a product name cannot close the script tag', () => {
    const text = safeJson({ name: '</script><script>alert(1)</script>' });
    expect(text).not.toContain('<');
    expect(JSON.parse(text).name).toBe('</script><script>alert(1)</script>');
  });

  it('describes a product the way the page shows it', () => {
    const data = productJsonLd(product);
    expect(data).toMatchObject({
      '@type': 'Product',
      name: 'River Race',
      sku: 'PP-RR-001',
      countryOfOrigin: 'IN',
      audience: { suggestedMinAge: 4 },
      offers: { price: '699.00', priceCurrency: 'INR', availability: 'https://schema.org/InStock' },
    });
    expect(data.image).toEqual(['http://x/a.jpg', 'http://x/b.jpg']);
    expect(data.offers.url).toMatch(/\/products\/river-race$/);
  });

  it('adds a rating only when there is a published review, a barcode only when there is one, and marks out of stock', () => {
    expect(productJsonLd(product)).not.toHaveProperty('aggregateRating');
    expect(productJsonLd(product)).not.toHaveProperty('gtin');
    const rated = productJsonLd({
      ...product,
      ratingAverage: 4.5,
      ratingCount: 12,
      gtin: '4006381333931',
      inStock: false,
    });
    expect(rated.aggregateRating).toEqual({
      '@type': 'AggregateRating',
      ratingValue: 4.5,
      reviewCount: 12,
    });
    expect(rated.gtin).toBe('4006381333931');
    expect(rated.offers.availability).toBe('https://schema.org/OutOfStock');
  });

  it('numbers breadcrumbs from 1 with full addresses, and gives the site a search action', () => {
    const list = breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Puzzles', path: '/category/puzzles' },
    ]);
    expect(list.itemListElement.map((item) => item.position)).toEqual([1, 2]);
    expect(list.itemListElement[1]!.item).toMatch(/^https?:\/\/.+\/category\/puzzles$/);
    expect(websiteJsonLd().potentialAction['query-input']).toContain('search_term_string');
  });
});

describe('page metadata', () => {
  it('adds the site name, a canonical link and social tags with the brand picture by default', () => {
    const meta = pageMetadata({ title: 'About', description: 'About us.', path: '/about' });
    expect(meta.title).toBe('About');
    expect(meta.alternates?.canonical).toBe('/about');
    expect(meta.openGraph).toMatchObject({ title: 'About | Play Peak', url: '/about' });
    expect(JSON.stringify(meta.openGraph?.images)).toContain('og-brand.png');
  });

  it('spells out the whole title when asked, uses a product photo when given, and can mark a page noindex', () => {
    const meta = pageMetadata({
      title: 'Play Peak: toys',
      description: 'd',
      path: '/',
      fullTitle: true,
      image: { url: 'http://x/a.jpg', alt: 'A' },
      noindex: true,
    });
    expect(meta.title).toEqual({ absolute: 'Play Peak: toys' });
    expect(JSON.stringify(meta.openGraph?.images)).toContain('http://x/a.jpg');
    expect(meta.robots).toEqual({ index: false, follow: false });
  });

  it('puts "page N" in the title from page 2', () => {
    expect(titleWithPage('All games', 1)).toBe('All games');
    expect(titleWithPage('All games', 2)).toBe('All games, page 2');
  });
});
