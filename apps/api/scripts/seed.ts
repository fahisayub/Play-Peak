import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { loadRootEnvFile, loadSettings, parseSettings } from '../src/config/load-settings';
import { seedSettingsSchema } from '../src/config/settings';
import { createMongoCategoryRepository } from '../src/modules/categories';
import { createMongoProductRepository } from '../src/modules/products';
import { createMongoReviewRepository } from '../src/modules/reviews';
import { createBetterAuthIdentity } from '../src/platform/auth/providers/better-auth/better-auth.identity';
import { connectDatabase } from '../src/platform/database';
import { chooseStorage } from '../src/platform/storage/storage.choice';
import { runSeed } from '../src/seed/run-seed';

const productsFile = resolve(import.meta.dirname, '../../../seed/products.json');
const reviewsFile = resolve(import.meta.dirname, '../../../seed/reviews.json');

async function main(): Promise<void> {
  loadRootEnvFile();
  const settings = loadSettings();
  const seedSettings = parseSettings(seedSettingsSchema, process.env);
  const flags = new Set(process.argv.slice(2));
  const database = await connectDatabase(settings.MONGODB_URI);
  try {
    const { provider } = createBetterAuthIdentity(database.connection, {
      secret: settings.BETTER_AUTH_SECRET,
      baseUrl: settings.BETTER_AUTH_URL,
      production: settings.NODE_ENV === 'production',
    });
    const { storage, kind } = chooseStorage(settings);
    const report = await runSeed(
      {
        identity: provider,
        admin: { email: seedSettings.SEED_ADMIN_EMAIL, password: seedSettings.SEED_ADMIN_PASSWORD },
        categories: createMongoCategoryRepository(database.connection),
        products: createMongoProductRepository(database.connection),
        storage,
        reviewDeps: { database, reviews: createMongoReviewRepository(database.connection) },
        readImage: (path) => readFile(join(dirname(productsFile), path)),
      },
      {
        production: settings.NODE_ENV === 'production',
        force: flags.has('--force'),
        demo: !flags.has('--no-demo'),
        productsFile,
        ...(flags.has('--no-reviews') ? {} : { reviewsFile }),
      },
    );
    const { people, catalogue, reviewsAdded } = report;
    console.log(
      `Images: ${kind === 'local' ? 'saved on this computer' : 'uploaded to the bucket'}.`,
    );
    console.log(`Admin ${people.adminCreated ? 'created' : 'already there'}.`);
    if (people.demoShopper) {
      console.log(
        `Demo shopper created: ${people.demoShopper.email} / ${people.demoShopper.password} (shown once, for local use only).`,
      );
    }
    if (reviewsAdded) console.log(`Reviews added from seed/reviews.json: ${reviewsAdded}.`);
    console.log(
      `Categories: ${catalogue.categories}. Products added: ${catalogue.productsAdded}, kept: ${catalogue.productsKept}. Pictures uploaded: ${catalogue.imagesUploaded}.`,
    );
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
