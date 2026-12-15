import type { IdentityProvider } from '../platform/auth/identity.port';
import { seedCatalogue, type CatalogueDeps, type CatalogueReport } from './seed-catalogue';
import { loadSeedProducts } from './seed-data';
import { seedPeople, type PeopleReport } from './seed-people';

export interface SeedOptions {
  production: boolean;
  force: boolean;
  demo: boolean;
  productsFile: string;
}

export interface SeedDeps extends CatalogueDeps {
  identity: IdentityProvider;
  admin: { email: string; password: string };
}

export interface SeedReport {
  people: PeopleReport;
  catalogue: CatalogueReport;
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
  return { people, catalogue };
}
