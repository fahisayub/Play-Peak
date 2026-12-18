import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo/site';

/** Every filter parameter is blocked as the first and as a later parameter, so `age=` never catches `page=` (docs/SEO.md section 4). */
const FILTER_PARAMETERS = [
  'q',
  'age',
  'playersMin',
  'playersMax',
  'category',
  'priceMin',
  'priceMax',
];

/**
 * Private pages are not blocked here: a crawler has to be able to read their `noindex` (docs/SEO.md section 5).
 * While `SITE_INDEXABLE` is off, every page says `noindex` itself and the sitemap is empty.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      disallow: FILTER_PARAMETERS.flatMap((name) => [`/*?${name}=`, `/*&${name}=`]),
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
