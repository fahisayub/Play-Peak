import type { Metadata } from 'next';
import { BRAND_IMAGE, SITE_NAME } from './site';

interface PageMetadataInput {
  title: string;
  description: string;
  /** The page's own address, such as `/products?page=2`. It becomes the canonical link. */
  path: string;
  /** Home spells its whole title out, so the " | Play Peak" ending is not added. */
  fullTitle?: boolean;
  image?: { url: string; alt: string };
  noindex?: boolean;
}

/** Title, description, canonical link and social tags for one page (docs/SEO.md section 3). */
export function pageMetadata({
  title,
  description,
  path,
  fullTitle,
  image,
  noindex,
}: PageMetadataInput): Metadata {
  const shown = fullTitle ? title : `${title} | ${SITE_NAME}`;
  const picture = image ?? { url: BRAND_IMAGE, alt: SITE_NAME };
  return {
    title: fullTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title: shown,
      description,
      url: path,
      images: [
        { url: picture.url, alt: picture.alt, ...(image ? {} : { width: 1200, height: 630 }) },
      ],
    },
    twitter: { card: 'summary_large_image', title: shown, description, images: [picture.url] },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
  };
}

/** "page 2" and later are part of the title and point their canonical at themselves (docs/SEO.md section 3). */
export const titleWithPage = (title: string, page: number): string =>
  page > 1 ? `${title}, page ${page}` : title;

/**
 * Pages that belong to one signed-in person: not for search results, but not blocked in `robots.txt` either,
 * so a search engine can see the `noindex` (docs/SEO.md section 1).
 */
export const privatePageMetadata = (title: string): Metadata => ({
  title,
  robots: { index: false, follow: false },
});
