import {
  devices,
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { problemsOn } from '../support/responsive';
import { prepareShop, type Shop } from '../support/responsive-data';
import { FULL, QUICK, ROUTES, type Size, type Who } from '../support/responsive-routes';

/**
 * Every screen, at every size, in every browser, against the responsive standard (docs/DESIGN.md section 4).
 * `bun run e2e` runs the quick set of sizes; `bun run e2e:responsive` (RESPONSIVE=full) runs all of them and
 * saves screenshots under responsive-shots/ to be looked at.
 */
const FULL_RUN = process.env.RESPONSIVE === 'full';

/** The phone projects open pages as the phone does (touch, pixel density) at the phone's own size. */
const PHONES = { pixel: devices['Pixel 7'], iphone: devices['iPhone 13'] } as const;
const phoneProfile = () => PHONES[test.info().project.name as keyof typeof PHONES];

let shop: Shop;
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  shop = await prepareShop(browser);
});

async function open(browser: Browser, size: Size, who: Who): Promise<BrowserContext> {
  const storageState = who === 'shopper' ? shop.shopper : who === 'admin' ? shop.admin : undefined;
  return browser.newContext({
    ...(phoneProfile() ?? { viewport: { width: size.width, height: size.height } }),
    ...(storageState ? { storageState } : {}),
  });
}

async function look(page: Page, size: Size, path: string): Promise<void> {
  if (size.text) {
    await page.addStyleTag({ content: `html { font-size: ${size.text}% !important; }` });
  }
  if (!size.shot) return;
  const folder = `responsive-shots/${test.info().project.name}/${size.name.replace(/ /g, '_')}`;
  mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: `${folder}/${path.replace(/[/?&=]/g, '_')}.png` });
}

/** Opens every screen at this size and returns what is wrong, one line each. */
async function problemsAt(browser: Browser, size: Size): Promise<string[]> {
  const report: string[] = [];
  for (const who of ['public', 'shopper', 'admin'] as const) {
    const context = await open(browser, size, who);
    const page = await context.newPage();
    for (const route of ROUTES.filter((r) => r.who === who)) {
      const path = route.path(shop.ids);
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await look(page, size, path);
      for (const problem of await problemsOn(page, size.width)) report.push(`${path}: ${problem}`);
    }
    await context.close();
  }
  return report;
}

for (const size of FULL_RUN ? FULL : QUICK) {
  test(`every screen meets the standard at ${size.name}`, async ({ browser }) => {
    test.skip(
      phoneProfile() !== undefined,
      'the phone projects are checked at their own size, below',
    );
    test.setTimeout(600_000);
    const report = await problemsAt(browser, size);
    expect(report, `${size.name}:\n${report.join('\n')}`).toEqual([]);
  });
}

test("every screen meets the standard at the phone's own size", async ({ browser }) => {
  const phone = phoneProfile();
  test.skip(phone === undefined, 'only the phone projects have a size of their own');
  test.setTimeout(600_000);
  const { width, height } = phone!.viewport;
  const size: Size = {
    name: `${test.info().project.name} ${width}x${height}`,
    width,
    height,
    shot: FULL_RUN,
  };
  const report = await problemsAt(browser, size);
  expect(report, `${size.name}:\n${report.join('\n')}`).toEqual([]);
});
