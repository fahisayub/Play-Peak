import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import { API_URL, SERVER_ENV, WEB_PORT, WEB_URL } from './support/e2e-env';

const root = resolve(import.meta.dirname, '../..');

/**
 * End-to-end tests (TEST-PLAN.md): a real API, a real web app and a real MongoDB replica set on their own ports.
 * They use the Chrome installed on the machine, so no browser is downloaded. Run them with `bun run e2e`.
 */
export default defineConfig({
  testDir: './tests',
  globalSetup: './support/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: WEB_URL,
    channel: 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'npx tsx src/server.ts',
      cwd: resolve(root, 'apps/api'),
      url: `${API_URL}/api/health`,
      env: SERVER_ENV,
      timeout: 60_000,
      reuseExistingServer: false,
    },
    {
      command: `npx next dev --port ${WEB_PORT}`,
      cwd: resolve(root, 'apps/web'),
      url: WEB_URL,
      env: SERVER_ENV,
      timeout: 120_000,
      reuseExistingServer: false,
    },
  ],
  outputDir: resolve(root, 'apps/e2e/.results'),
});
