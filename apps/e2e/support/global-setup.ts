import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { SERVER_ENV } from './e2e-env';
import { withDatabase } from './database';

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
}
