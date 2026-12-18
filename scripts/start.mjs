// The one start command for the live service: `node scripts/start.mjs` (spec 008, docs/OPERATIONS.md section 3).
// The host gives one public port in `PORT`; the web app uses it, and the API stays inside on the port in `API_URL`.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { planServices, runServices } from './supervisor.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const webDir = resolve(root, 'apps/web');
const log = (message) => console.log(`[start] ${message}`);

try {
  const plan = planServices({
    env: process.env,
    webPort: Number(process.env.PORT || 3000),
    apiEntry: resolve(root, 'apps/api/dist/server.js'),
    nextBin: createRequire(resolve(webDir, 'package.json')).resolve('next/dist/bin/next'),
    webDir,
  });
  const { done, stop } = runServices(plan, { spawn, fetchFn: fetch, sleep, now: Date.now, log });
  process.on('SIGTERM', () => stop('SIGTERM'));
  process.on('SIGINT', () => stop('SIGTERM'));
  process.exitCode = await done;
} catch (error) {
  log(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
