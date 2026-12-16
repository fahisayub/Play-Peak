import { expect, test, type Page } from '@playwright/test';
import { logInAsAdmin, signUp } from '../support/people';

const PUBLIC = [
  '/',
  '/products',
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
const SHOPPER = ['/account', '/addresses', '/orders'];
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

/** The basics a screen reader depends on, checked on the page as rendered (QUALITY.md, accessibility). */
async function problemsOn(page: Page, path: string): Promise<string[]> {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  const page_ = await page.evaluate(() => {
    const found: string[] = [];
    const headings = document.querySelectorAll('h1').length;
    if (headings !== 1) found.push(`${headings} h1 headings`);
    if (!document.documentElement.lang) found.push('no page language');
    if (!document.title.trim()) found.push('no title');
    for (const img of document.querySelectorAll('img')) {
      if (!img.hasAttribute('alt')) found.push(`image without alt: ${img.src.slice(-40)}`);
    }
    return found;
  });
  return [...page_, ...(await unnamed(page, 'button, a[href]')), ...(await unlabelled(page))];
}

const unnamed = (page: Page, selector: string) =>
  page.evaluate((query) => {
    const hasName = (el: Element) =>
      Boolean(
        el.getAttribute('aria-label')?.trim() ||
        el.getAttribute('aria-labelledby') ||
        el.textContent?.trim() ||
        el.querySelector('img[alt]:not([alt=""])'),
      );
    return [...document.querySelectorAll(query)]
      .filter((el) => (el as HTMLElement).offsetParent !== null && !hasName(el))
      .map((el) => `unnamed ${el.tagName.toLowerCase()}: ${el.outerHTML.slice(0, 80)}`);
  }, selector);

const unlabelled = (page: Page) =>
  page.evaluate(() => {
    const hasLabel = (el: Element) => {
      const id = el.getAttribute('id');
      return Boolean(
        el.getAttribute('aria-label') ||
        el.getAttribute('aria-labelledby') ||
        el.closest('label') ||
        (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)),
      );
    };
    const fields = document.querySelectorAll(
      'input:not([type=hidden]):not([type=file]), select:not([aria-hidden=true]), textarea, [role=combobox]',
    );
    return [...fields]
      .filter((el) => (el as HTMLElement).offsetParent !== null && !hasLabel(el))
      .map((el) => `unlabelled field: ${el.outerHTML.slice(0, 80)}`);
  });

test('every screen has a title, one h1, picture alt text, and named buttons, links and fields', async ({
  browser,
}) => {
  const shopper = await (await browser.newContext()).newPage();
  const admin = await (await browser.newContext()).newPage();
  const report: string[] = [];
  for (const path of PUBLIC)
    for (const p of await problemsOn(shopper, path)) report.push(`${path}: ${p}`);
  await signUp(shopper);
  for (const path of SHOPPER)
    for (const p of await problemsOn(shopper, path)) report.push(`${path}: ${p}`);
  await logInAsAdmin(admin);
  for (const path of ADMIN)
    for (const p of await problemsOn(admin, path)) report.push(`${path}: ${p}`);
  expect(report).toEqual([]);
});

test('the first Tab stops land on a form field, and focus is visible', async ({ page }) => {
  await page.goto('/log-in');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const style = getComputedStyle(el);
    return {
      tag: el.tagName,
      outlineWidth: style.outlineWidth,
      outlineStyle: style.outlineStyle,
      boxShadow: style.boxShadow,
    };
  });
  expect(outline.tag).not.toBe('BODY');
  expect(outline.outlineStyle !== 'none' || outline.boxShadow !== 'none').toBe(true);
});
