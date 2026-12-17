import { expect, test, type Page } from '@playwright/test';
import { addAddress, signUp } from '../support/people';

const WIDTHS = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** One board game in the cart, from its own page. */
async function addGame(page: Page, slug: string) {
  await page.goto(`/products/${slug}`);
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText('Added to your cart.').first()).toBeVisible();
}

test('the offer is said on the board games page and on a board game, and not on other products', async ({
  page,
}) => {
  const offer = 'Bundle deal: any 2 board games, 10% off. Applied automatically in your cart.';
  await page.goto('/category/board-games');
  await expect(page.getByText(offer)).toBeVisible();
  await page.goto('/products/dig-up');
  await expect(page.getByText(offer)).toBeVisible();
  await page.goto('/products/hydraulic-crane');
  await expect(page.getByText(/Bundle deal/)).toHaveCount(0);
  await page.goto('/category/puzzles');
  await expect(page.getByText(/Bundle deal/)).toHaveCount(0);
});

test('one board game invites a second, a tap adds it, and the same total is paid and recorded', async ({
  page,
}) => {
  await signUp(page);
  await addGame(page, 'dig-up');
  await expect(
    page.getByText('Added to your cart. Add one more board game to save 10%.').first(),
  ).toBeVisible();
  // The product page now says what buying a second game saves.
  await page.goto('/products/monopoly');
  await expect(page.getByText(/buy this with .* and save ₹[\d,.]+ on both\./)).toBeVisible();

  await page.goto('/cart');
  await expect(
    page.getByRole('heading', { name: 'Add one more board game, save 10%' }),
  ).toBeVisible();
  await expect(page.getByText(/You have 1 of 2/)).toBeVisible();
  const tile = page.getByRole('button', { name: /^Add, save ₹[\d,.]+:/ }).first();
  await expect(tile).toBeVisible();
  // Nothing was added by the page itself.
  await expect(page.getByRole('listitem').filter({ hasText: 'each' })).toHaveCount(1);

  await tile.click();
  await expect(
    page.getByRole('heading', { name: 'Bundle deal applied: 10% off your 2 board games.' }),
  ).toBeVisible();
  const summary = page.getByRole('complementary');
  await expect(summary.getByText('Subtotal')).toBeVisible();
  await expect(summary.getByText('Bundle deal (10% off board games)')).toBeVisible();
  const total = (await summary.locator('dd').last().textContent())!.trim();

  await page.getByRole('link', { name: 'Check out' }).click();
  await addAddress(page);
  await expect(page.getByRole('button', { name: `Pay ${total}` })).toBeVisible();
  await page.getByRole('button', { name: `Pay ${total}` }).click();
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();
  await expect(page.getByText('Bundle deal (10% off board games)')).toBeVisible();
  await expect(page.getByText(total).first()).toBeVisible();

  await page.goto('/orders');
  await page
    .getByRole('link', { name: /PP-\d{6}/ })
    .first()
    .click();
  await expect(page.getByText('Bundle deal (10% off board games)')).toBeVisible();
  await expect(page.getByText('Total (no shipping charge)')).toBeVisible();
});

test('removing a game says the deal ended and brings the prompt back', async ({ page }) => {
  await signUp(page);
  await addGame(page, 'dig-up');
  await addGame(page, 'monopoly');
  await page.goto('/cart');
  await expect(page.getByText('Bundle deal applied: 10% off your 2 board games.')).toBeVisible();
  await page
    .getByRole('button', { name: /Remove/ })
    .first()
    .click();
  await expect(
    page
      .getByText('The bundle deal no longer applies. Add one more board game to get it back.')
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Add one more board game, save 10%' }),
  ).toBeVisible();
});

for (const size of WIDTHS) {
  test(`the cart does not scroll sideways at ${size.name} width, with the prompt or the deal on`, async ({
    browser,
  }) => {
    const page = await (await browser.newContext({ viewport: size })).newPage();
    await signUp(page);
    await addGame(page, 'dig-up');
    await page.goto('/cart');
    await expect(page.getByRole('button', { name: /^Add, save/ }).first()).toBeVisible();
    expect(await sideways(page), `prompt at ${size.name}`).toBeLessThanOrEqual(0);
    await addGame(page, 'monopoly');
    await page.goto('/cart');
    await expect(page.getByText(/Bundle deal applied/)).toBeVisible();
    expect(await sideways(page), `deal at ${size.name}`).toBeLessThanOrEqual(0);
    await page.goto('/checkout');
    expect(await sideways(page), `checkout at ${size.name}`).toBeLessThanOrEqual(0);
  });
}
