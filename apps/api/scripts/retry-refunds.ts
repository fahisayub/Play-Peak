import { compose } from '../src/composition';
import { loadRootEnvFile, loadSettings } from '../src/config/load-settings';

const BATCH = 50;

/** The daily job's refund step (docs/OPERATIONS.md §6): asks again for money that could not be returned the first time. */
async function main(): Promise<void> {
  loadRootEnvFile();
  const { checkout, database } = await compose(loadSettings());
  try {
    const { tried, refunded } = await checkout.retryRefunds(BATCH);
    console.log(
      `Refunds waiting: ${tried}. Returned now: ${refunded}. Still waiting: ${tried - refunded}.`,
    );
  } finally {
    await database.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
