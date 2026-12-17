import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { SERVER_ENV, WEB_URL } from './e2e-env';
import { withDatabase } from './database';
import { ROUTES } from './responsive-routes';

const SOME_ID = '0'.repeat(24);

/**
 * Asks the development server for every screen once, so each is built before any test needs it. Building a screen
 * the first time can take a minute, which made the first test to visit it fail by timing out, mostly in the slower
 * browsers. A screen that answers with an error or a redirect still gets built, so the answer is ignored.
 */
async function buildEveryScreen(): Promise<void> {
  const ids = { slug: 'warm-up', productId: SOME_ID, orderId: SOME_ID, paymentId: SOME_ID };
  for (const route of ROUTES) {
    try {
      await fetch(`${WEB_URL}${route.path(ids)}`, {
        redirect: 'manual',
        signal: AbortSignal.timeout(120_000),
      });
    } catch {
      // Not a failure of the setup: the tests will say if the screen does not work.
    }
  }
}

/** Empties the end-to-end database and fills it from the seed, so every run starts the same. */
export default async function globalSetup(): Promise<void> {
  await withDatabase((db) => db.dropDatabase());
  const apiFolder = resolve(import.meta.dirname, '../../api');
  const seed = spawnSync('npx', ['tsx', 'scripts/seed.ts', '--no-demo'], {
    cwd: apiFolder,
    env: { ...process.env, ...SERVER_ENV },
    encoding: 'utf8',
  });
  if (seed.status !== 0) {
    throw new Error(`The seed failed:\n${seed.stdout}\n${seed.stderr}`);
  }
  await buildEveryScreen();
}
