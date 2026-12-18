import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@/components/container';
import { JsonLd } from '@/components/json-ld';
import { TornEdge } from '@/components/torn-edge';
import { fetchCategories, fetchProducts } from '@/features/catalogue/catalogue-api';
import { HomePicker } from '@/features/catalogue/home-picker';
import { ProductGrid } from '@/features/catalogue/product-grid';
import { pageMetadata } from '@/lib/seo/page-metadata';
import { organizationJsonLd, websiteJsonLd } from '@/lib/seo/structured-data';

export const metadata: Metadata = pageMetadata({
  title: 'Play Peak: toys and board games by age',
  description: "Find toys and games by your child's age and number of players.",
  path: '/',
  fullTitle: true,
});

const STEPS = [
  {
    title: 'Pick the age.',
    text: 'We only show things the maker says are right for it, or for younger children.',
  },
  { title: 'Pick the players.', text: 'Solo, a pair or the whole family.' },
  {
    title: 'Check before you buy.',
    text: 'Play time and price are on every card. Small-parts notes are on the product page.',
  },
];

/** If the shelves cannot be read, the pickers still work (docs/SCREENS.md, Home states). */
export default async function HomePage() {
  const [newest, categories] = await Promise.all([
    fetchProducts({ page: 1 }, 4).catch(() => null),
    fetchCategories().catch(() => []),
  ]);
  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      <JsonLd data={websiteJsonLd()} />
      <Container className="pt-8 md:pt-12">
        <h1 className="text-[2.375rem] leading-[1.05] md:text-[3.5rem]">Who&apos;s playing?</h1>
        <p className="mb-6 mt-2 text-ink-soft">
          Pick an age and a number of players. We&apos;ll show what fits.
        </p>
        <HomePicker />
      </Container>
      <section className="relative mt-16 bg-paper-2 pb-10 pt-6">
        <TornEdge className="fill-paper-2" />
        <Container>
          <h2>How it works</h2>
          <ol className="mt-5 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <span className="font-heading text-xl font-bold">
                  {index + 1}. {step.title}
                </span>
                <p className="mt-1">{step.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>
      {newest && newest.items.length > 0 ? (
        <Container className="mt-14">
          <h2 className="mb-5">Newest</h2>
          <ProductGrid products={newest.items} priorityCount={4} />
        </Container>
      ) : null}
      {categories.length > 0 ? (
        <Container className="mt-14">
          <h2 className="mb-5">Shop by kind</h2>
          <ul className="flex flex-wrap gap-3">
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  href={`/category/${category.slug}`}
                  className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-ink-soft bg-card px-5 font-semibold text-ink no-underline hover:bg-paper-2"
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      ) : null}
    </>
  );
}
