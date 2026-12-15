import { safeJson } from '@/lib/seo/structured-data';

/** Structured data in the server's HTML, with `<` escaped so nothing in it can end the script. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(data) }} />;
}
