import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { API_URL, SERVER_ENV, STUB_URL, WEB_PORT, WEB_URL } from './support/e2e-env';

const root = resolve(import.meta.dirname, '../..');

/**
 * End-to-end tests (docs/TEST-PLAN.md): a real API, a real web app and a real MongoDB replica set on their own ports.
 *
 * Every browser family has to work (spec 006): Chromium (the Chrome installed on the machine), Firefox and WebKit,
 * which is the engine of Safari and of every browser on an iPhone. The two phone projects use a Pixel and an iPhone
 * profile (touch, screen size, pixel density) and run only the files in PHONE_TESTS. Firefox and WebKit are a
 * one-off download: `npx playwright install firefox webkit`.
 *
 * All projects share one database, so `bun run e2e` runs them one after another (support/run-projects.mjs), each
 * with a fresh database. Running a single engine: `bun run e2e -- --project=webkit`.
 */
const PHONE_TESTS = /(buy|responsive)\.spec\.ts$/;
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
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    // WebKit is slower than Chrome against the Next.js development server, so its long journeys get twice the time and a
    // failed test one more try (a retry that passes is reported as flaky, never hidden).
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, timeout: 120_000, retries: 1 },
    { name: 'pixel', use: { ...devices['Pixel 7'], channel: 'chrome' }, testMatch: PHONE_TESTS },
    {
      name: 'iphone',
      use: { ...devices['iPhone 13'] },
      testMatch: PHONE_TESTS,
      timeout: 120_000,
      retries: 1,
    },
  ],
  webServer: [
    {
      command: 'npx tsx support/razorpay-stub-server.ts',
      cwd: resolve(root, 'apps/e2e'),
      url: `${STUB_URL}/__control/health`,
      timeout: 30_000,
      reuseExistingServer: false,
    },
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
