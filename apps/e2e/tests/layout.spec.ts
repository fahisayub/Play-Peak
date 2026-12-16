import { expect, test, type Page } from '@playwright/test';
import { logInAsAdmin, signUp } from '../support/people';

const WIDTHS = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

const PUBLIC = [
  '/',
  '/products',
  '/products?age=8&playersMin=2&playersMax=4',
  '/category/board-games',
  '/cart',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/shipping-returns',
  '/sign-up',
  '/log-in',
  '/no-such-page',
];
const SHOPPER = ['/account', '/addresses', '/orders', '/cart'];
const ADMIN = [
  '/admin',
  '/admin/products',
  '/admin/products/new',
  '/admin/categories',
  '/admin/orders',
  '/admin/customers',
  '/admin/reviews',
  '/admin/team',
];

/** The first few elements poking out past the right edge, so a failure says where to look. */
const culprits = (page: Page) =>
  page.evaluate(() => {
    const edge = document.documentElement.clientWidth;
    return [...document.body.querySelectorAll('*')]
      .filter((el) => el.getBoundingClientRect().right > edge + 1)
      .filter((el) => !el.parentElement?.closest('[class*="overflow-x-auto"]'))
      .slice(0, 3)
      .map(
        (el) =>
          `<${el.tagName.toLowerCase()} class="${el.className}"> ${(el.textContent ?? '').slice(0, 40)}`,
      );
  });

async function expectNoSidewaysScroll(page: Page, path: string, label: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  const where = overflow > 0 ? await culprits(page) : [];
  expect(
    overflow,
    `${label} ${path} scrolls sideways by ${overflow}px: ${where.join(' | ')}`,
  ).toBeLessThanOrEqual(0);
}

for (const size of WIDTHS) {
  test(`no page scrolls sideways at ${size.name} width (${size.width}px)`, async ({ browser }) => {
    const shopper = await (await browser.newContext({ viewport: size })).newPage();
    const admin = await (await browser.newContext({ viewport: size })).newPage();
    for (const path of PUBLIC) await expectNoSidewaysScroll(shopper, path, size.name);
    await signUp(shopper);
    for (const path of SHOPPER) await expectNoSidewaysScroll(shopper, path, size.name);
    await logInAsAdmin(admin);
    for (const path of ADMIN) await expectNoSidewaysScroll(admin, path, size.name);
  });
}
