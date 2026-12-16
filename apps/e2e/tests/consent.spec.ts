import { expect, test, type Page } from '@playwright/test';

type Layered = { dataLayer?: unknown[] };

const dataLayer = (page: Page) =>
  page.evaluate(() =>
    ((window as unknown as Layered).dataLayer ?? []).map((entry) =>
      Array.from(entry as ArrayLike<unknown>),
    ),
  );

test('no analytics runs until Accept, page addresses are cleaned, and Decline removes it again', async ({
  page,
}) => {
  const asked: string[] = [];
  await page.route(/googletagmanager\.com|clarity\.ms/, (route) => {
    asked.push(route.request().url());
    return route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
  });

  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Cookies' })).toBeVisible();
  await page.goto('/products?q=lego&age=8&playersMin=3&playersMax=4');
  expect(asked).toEqual([]);
  expect(await page.evaluate(() => typeof (window as unknown as Layered).dataLayer)).toBe(
    'undefined',
  );

  await page.getByRole('button', { name: 'Accept' }).click();
  await expect.poll(() => asked.length).toBe(2);
  expect(asked.some((url) => url.includes('G-E2ETEST01'))).toBe(true);
  expect(asked.some((url) => url.includes('e2etest01'))).toBe(true);

  const sent = JSON.stringify(await dataLayer(page));
  expect(sent).toContain('"page_view"');
  expect(sent).toContain('"search"');
  expect(sent).not.toContain('lego');
  expect(sent).not.toMatch(/age=8|q=lego/);

  await page.getByRole('button', { name: 'Cookie settings' }).click();
  await page.getByRole('button', { name: 'Decline' }).click();
  await page.waitForLoadState('load');
  await page.goto('/');
  await expect(page.locator('#ga4-script, #clarity-script')).toHaveCount(0);
  const cookies = (await page.context().cookies()).map((cookie) => cookie.name);
  expect(cookies.filter((name) => name.startsWith('_ga') || name.startsWith('_cl'))).toEqual([]);
});

test('a page is reported once, not twice, for a visitor who already accepted', async ({ page }) => {
  await page.route(/googletagmanager\.com|clarity\.ms/, (route) =>
    route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'Accept' }).click();
  await page.goto('/about');
  await expect.poll(async () => (await dataLayer(page)).length).toBeGreaterThan(2);
  const views = (await dataLayer(page)).filter((entry) => entry[1] === 'page_view');
  expect(views).toHaveLength(1);
});
