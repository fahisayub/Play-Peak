import { expect, test, type Browser, type Page } from '@playwright/test';
import { signUp } from '../support/people';
import { pickFirstGame } from '../support/shopping';

const BENGALURU = { latitude: 12.9797, longitude: 77.5907 };
const KOCHI = { latitude: 9.9312, longitude: 76.2673 };
const LONDON = { latitude: 51.5072, longitude: -0.1276 };

/** A signed-in shopper whose browser has been told where it is (or, with no place, never asked). */
async function shopperAt(
  browser: Browser,
  place?: { latitude: number; longitude: number },
): Promise<Page> {
  const context = await browser.newContext(
    place ? { permissions: ['geolocation'], geolocation: place } : {},
  );
  const page = await context.newPage();
  await signUp(page);
  await page.goto('/addresses');
  return page;
}

const useMyLocation = (page: Page) => page.getByRole('button', { name: 'Use my location' });
const status = (page: Page) => page.getByRole('status').filter({ hasText: /\S/ });

test('Use my location fills city, state and PIN, leaves the rest, and the address saves', async ({
  browser,
}) => {
  const page = await shopperAt(browser, BENGALURU);
  await page.getByLabel('Full name').fill('Asha Rao');
  await page.getByLabel('Phone number').fill('9876543210');
  await page.getByLabel('Address').fill('12 Park Road');

  await useMyLocation(page).click();
  await expect(status(page)).toContainText(
    'Filled in Bengaluru, Karnataka 560001. Please check them before saving.',
  );
  await expect(page.getByLabel('City')).toHaveValue('Bengaluru');
  await expect(page.getByLabel('PIN code')).toHaveValue('560001');
  await expect(page.getByRole('combobox', { name: 'State' })).toContainText('Karnataka');
  await expect(page.getByLabel('Full name')).toHaveValue('Asha Rao');
  await expect(page.getByLabel('Address')).toHaveValue('12 Park Road');

  await page.getByRole('button', { name: 'Save address' }).click();
  await expect(page.getByText('Address saved.').first()).toBeVisible();
  await expect(page.getByText('Bengaluru, Karnataka 560001')).toBeVisible();
});

test('a place with no PIN code fills the rest and asks for the PIN', async ({ browser }) => {
  const page = await shopperAt(browser, KOCHI);
  await page.getByLabel('PIN code').fill('682001');
  await useMyLocation(page).click();
  await expect(status(page)).toContainText('We could not find the PIN code. Please type it.');
  await expect(page.getByLabel('City')).toHaveValue('Kochi');
  await expect(page.getByRole('combobox', { name: 'State' })).toContainText('Kerala');
  await expect(page.getByLabel('PIN code')).toHaveValue('682001');
});

test('a refused location leaves the form usable and says how to allow it', async ({ browser }) => {
  const page = await shopperAt(browser);
  await useMyLocation(page).click();
  await expect(status(page)).toContainText('Location is blocked for this site');
  await expect(useMyLocation(page)).toBeEnabled();
  await page.getByLabel('City').fill('Pune');
  await expect(page.getByLabel('City')).toHaveValue('Pune');
});

test('a spot outside India is refused with a plain message', async ({ browser }) => {
  const page = await shopperAt(browser, LONDON);
  await useMyLocation(page).click();
  await expect(status(page)).toContainText('works only for places in India');
  await expect(page.getByLabel('City')).toHaveValue('');
});

test('the button is in checkout too, and the position never goes to the address on the page', async ({
  browser,
}) => {
  const page = await shopperAt(browser, BENGALURU);
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await pickFirstGame(page);
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText('Added to your cart.').first()).toBeVisible();
  await page.goto('/checkout');
  await useMyLocation(page).click();
  await expect(page.getByLabel('City')).toHaveValue('Bengaluru');
  // A position in a web address could be kept by a log; it must travel in the body only.
  expect(asked.filter((url) => /12\.97|77\.59/.test(url))).toEqual([]);
  expect(asked.some((url) => url.endsWith('/api/v1/addresses/locate'))).toBe(true);
});

test('the response headers let only this site ask for the location', async ({ request }) => {
  const response = await request.get('/');
  expect(response.headers()['permissions-policy']).toBe('geolocation=(self)');
});
