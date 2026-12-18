# Play Peak SEO specification

**Status: confirmed, 2026-12-15.** Build plan step 0.7. Requirement SEO-1.

## 1. Indexing switch

Version 1 takes no real money and starts with sample data, so it should not appear in search as a working shop. `SITE_INDEXABLE=false` (the default) adds `noindex` to every page and leaves `sitemap.xml` empty. Set it to `true` only for real sales. Preview deployments are always `false`.

`SITE_URL` sets the one official address. Canonical links, the sitemap and social tags use it. Any other host, including the `onrender.com` address (the live shop's official address is `https://playpeak.rehours.com`), redirects to it permanently. The API sends `X-Robots-Tag: noindex`.

## 2. Addresses

| Page | Address |
| --- | --- |
| Home, list, about | `/`, `/products`, `/about` |
| Category | `/category/[slug]` |
| Product | `/products/[slug]` |
| Information | `/privacy`, `/terms`, `/shipping-returns`, `/contact` |

- Lowercase words joined by hyphens, no trailing slash. A duplicate name gets a number: `river-race-2`.
- A slug **never changes** after creation, even if the name does, so links do not break.
- Archived or unknown product: **404**. Restoring it brings back the same address.
- Out of stock: the page stays, marked out of stock.

## 3. Page metadata

One `<h1>` per page. Aim for titles up to 60 characters and descriptions up to 155.

| Page | Title | Description | `<h1>` |
| --- | --- | --- | --- |
| Home | Play Peak: toys and board games by age | Find toys and games by your child's age and number of players. | Who's playing? |
| List | All toys and board games \| Play Peak | Fixed sentence | All games and toys |
| Category | {Category} for every age \| Play Peak | Category description | {Category} |
| Product | {Name}, ages {boxAge}+ \| Play Peak | {Ages, players, play time}. Then the start of the description | {Name} |
| About, information | {Page} \| Play Peak | One written sentence each | {Page} |

Every public page has a canonical link to itself and Open Graph tags (title, description, address, image). Products use their photo; other pages use one 1200×630 brand image. Page 2 and later add "page N" to the title and point the canonical at themselves.

## 4. Filters, search and pages

| Address | Treatment |
| --- | --- |
| `/products`, `/category/x`, with or without `page` | Indexed |
| Any filter or search parameter | Not crawled |

Google advises blocking crawling of filtered addresses that need not be indexed ([faceted navigation](https://developers.google.com/crawling/docs/faceted-navigation)). Each parameter is blocked **both as first and as later parameter**. A single loose rule for `age=` would also match `page=`.

```text
User-agent: *
Disallow: /*?q=
Disallow: /*&q=
Disallow: /*?age=
Disallow: /*&age=
…the same pair for playersMin, playersMax, category, priceMin, priceMax
Sitemap: {SITE_URL}/sitemap.xml
```

## 5. Private pages

Sign up, log in, cart, checkout, orders, addresses, account and admin carry `noindex`. They are **not** blocked in `robots.txt`, because a crawler must be able to read the `noindex`.

## 6. Product structured data

JSON-LD in the server's HTML, on product pages:

```json
{ "@context": "https://schema.org", "@type": "Product",
  "name": "River Race", "description": "…", "image": ["https://…/river-race.webp"],
  "sku": "PP-RR-001", "brand": { "@type": "Brand", "name": "…" },
  "countryOfOrigin": "IN",
  "audience": { "@type": "PeopleAudience", "suggestedMinAge": 5 },
  "offers": { "@type": "Offer", "url": "https://…/products/river-race",
    "price": "699.00", "priceCurrency": "INR",
    "availability": "https://schema.org/InStock",
    "itemCondition": "https://schema.org/NewCondition" } }
```

- The values must match what the page shows.
- **Rating:** add `aggregateRating` (average and count) only when the product has a published review, matching what the page shows. Never invent one.
- The first 10 published reviews are in the server's HTML.
- No shipping or return details until real policies exist.
- Text from the database is escaped (`<` as `<`) so a product name cannot break out of the script tag.
- Also: `BreadcrumbList` (Home, category, product) on product and category pages; `Organization` and `WebSite` on home.
- Google lists name, image and an offer as the core of a [merchant listing](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing). Check the current property list and run the Rich Results Test before launch. Include `gtin` when a product has a barcode.

## 7. Sitemap, errors and redirects

- `sitemap.xml`: home, list, categories, products that are not archived (with `updatedAt` as last modified), about and information pages. No filtered or private addresses.
- A missing page returns a real **404**. In Next.js, a response that has started streaming stays `200`, so product and category pages must check existence **before** any loading skeleton or Suspense boundary, and no parent `loading.tsx` may wrap them ([Next.js loading docs](https://nextjs.org/docs/app/api-reference/file-conventions/loading)).
- Server errors return 500, never a friendly page with 200.

## 8. Content and speed

- Product and list content is rendered on the server and readable without JavaScript.
- Categories link to products; products link back through breadcrumbs.
- Image alt text is the product name; files are named from the slug.
- Speed targets are in `docs/QUALITY.md`.
- Free hosting sleeps. A crawler may meet a slow or failed first request, so use a paid plan before relying on search.

## 9. Checks before launch

- [ ] Each page type has the title, description, canonical and social tags above
- [ ] Rich Results Test passes for a product in and out of stock
- [ ] `?page=2` is crawlable and every filter address is not
- [ ] Unknown and archived products return status 404
- [ ] `noindex` on private pages; `SITE_INDEXABLE` set deliberately
- [ ] Sitemap submitted in Search Console
