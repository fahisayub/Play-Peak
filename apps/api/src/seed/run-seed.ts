import type { IdentityProvider } from '../platform/auth/identity.port';
import { seedCatalogue, type CatalogueDeps, type CatalogueReport } from './seed-catalogue';
import { loadSeedProducts } from './seed-data';
import { seedPeople, type PeopleReport } from './seed-people';
import { loadSeedReviews, seedReviews, type ReviewDeps } from './seed-reviews';

export interface SeedOptions {
  production: boolean;
  force: boolean;
  demo: boolean;
  productsFile: string;
  /** The reviews file, or nothing to add no reviews. */
  reviewsFile?: string;
}

export interface SeedDeps extends CatalogueDeps {
  identity: IdentityProvider;
  /** What the reviews need besides the products; left out when no reviews are wanted. */
  reviewDeps?: Pick<ReviewDeps, 'database' | 'reviews'>;
  admin: { email: string; password: string };
}

export interface SeedReport {
  people: PeopleReport;
  catalogue: CatalogueReport;
  /** How many reviews were added from `seed/reviews.json`. */
  reviewsAdded: number;
}

/** Safe to run again: it only adds what is missing. Against production it needs `--force`. */
export async function runSeed(deps: SeedDeps, options: SeedOptions): Promise<SeedReport> {
  if (options.production && !options.force) {
    throw new Error(
      'This looks like production. The seed adds sample products and an admin. Run it again with --force if that is what you want.',
    );
  }
  const products = await loadSeedProducts(options.productsFile);
  const people = await seedPeople(deps.identity, deps.admin, {
    demo: options.demo && !options.production,
  });
  const catalogue = await seedCatalogue(deps, products);
  const reviewsAdded =
    options.reviewsFile && deps.reviewDeps
      ? await seedReviews(
          { ...deps.reviewDeps, products: deps.products },
          await loadSeedReviews(options.reviewsFile),
        )
      : 0;
  return { people, catalogue, reviewsAdded };
}
