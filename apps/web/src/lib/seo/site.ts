/** The one official address (docs/SEO.md section 1). Canonical links, the sitemap and social tags use it. */
export const SITE_URL = (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
export const SITE_NAME = 'Play Peak';

/** Version 1 is a demo, so it stays out of search until this is set deliberately (docs/SEO.md section 1). */
export const SITE_INDEXABLE = process.env.SITE_INDEXABLE === 'true';

/** The 1200x630 picture other pages share when they have no photo of their own. */
export const BRAND_IMAGE = '/og-brand.png';

export const absoluteUrl = (path: string): string =>
  `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
