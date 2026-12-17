import { expect, test, type Page } from '@playwright/test';
import { addAddress, logInAsAdmin, signUp } from '../support/people';

const WIDTHS = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** A signed-in shopper at checkout with one game (Dig Up, ₹499) and an address. */
async function atCheckout(page: Page) {
  await signUp(page);
  await page.goto('/products/dig-up');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText('Added to your cart.').first()).toBeVisible();
  await page.goto('/cart');
  await expect(
    page.getByText('Gift wrap and a message are available at checkout, ₹49.'),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Check out' }).click();
  await addAddress(page);
  await expect(page.getByRole('button', { name: 'Pay ₹499' })).toBeVisible();
}

test('wrap and a message: chosen from photos, priced, paid and read back by the shopper and the team', async ({
  page,
  browser,
}) => {
  await atCheckout(page);
  const box = page.getByRole('checkbox', { name: /^Add gift wrap, ₹49/ });
  await expect(box).not.toBeChecked();
  await expect(page.getByRole('radio', { name: /Mountain Peak/ })).toHaveCount(0);

  await box.check();
  await expect(page.getByRole('radio', { name: /Classic Kraft/ })).toBeVisible();
  await expect(page.getByRole('radio', { name: /Party Pop/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pay ₹548' })).toBeDisabled();

  // The example photos open, move, and give the page back on Escape.
  const examples = page.getByRole('button', { name: 'See examples: Mountain Peak' });
  await examples.click();
  const dialog = page.getByRole('dialog', { name: 'Mountain Peak: example photos' });
  await expect(dialog.getByText('Example photo', { exact: true })).toBeVisible();
  await expect(dialog.getByText('1 of 4')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByText('2 of 4')).toBeVisible();
  await expect(dialog.getByText('plain shipping carton')).toBeVisible();
  await expect
    .poll(() => dialog.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(100);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(examples).toBeFocused();

  await page.getByRole('radio', { name: /Mountain Peak/ }).check();
  await page.getByLabel('Your message (optional)').fill('Happy birthday, Aarav!');
  await expect(page.getByText('22 of 150 characters')).toBeVisible();
  await expect(page.getByTestId('gift-card-preview')).toHaveText('Happy birthday, Aarav!');
  await expect(
    page.getByRole('region', { name: 'Order summary' }).getByText('Gift wrap'),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Pay ₹548' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();
  await expect(page.getByText('Gift wrap: Mountain Peak')).toBeVisible();
  await expect(page.getByTestId('gift-message')).toHaveText('Happy birthday, Aarav!');
  const orderLink = await page.getByRole('link', { name: 'View this order' }).getAttribute('href');

  await page.goto(orderLink!);
  await expect(page.getByText('Gift wrap: Mountain Peak')).toBeVisible();
  await expect(page.getByTestId('gift-message')).toHaveText('Happy birthday, Aarav!');
  await expect(page.getByText('Total (no shipping charge)')).toBeVisible();

  const team = await (await browser.newContext()).newPage();
  await logInAsAdmin(team);
  await team.goto(`/admin${orderLink!}`);
  await expect(team.getByText(/pack this order/)).toBeVisible();
  await expect(team.getByTestId('gift-message')).toHaveText('Happy birthday, Aarav!');
  await expect(team.getByText('Mountain Peak (₹49)')).toBeVisible();
});

test('nothing is added and nothing is shown when the box is not ticked', async ({ page }) => {
  await atCheckout(page);
  await page.getByRole('button', { name: 'Pay ₹499' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();
  await expect(page.getByText(/Gift wrap/)).toHaveCount(0);
});

test('unticking again takes the wrap off the total', async ({ page }) => {
  await atCheckout(page);
  const box = page.getByRole('checkbox', { name: /^Add gift wrap/ });
  await box.check();
  await page.getByRole('radio', { name: /Party Pop/ }).check();
  await expect(page.getByRole('button', { name: 'Pay ₹548' })).toBeEnabled();
  await box.uncheck();
  await expect(page.getByRole('button', { name: 'Pay ₹499' })).toBeEnabled();
  await expect(
    page.getByRole('region', { name: 'Order summary' }).getByText('Gift wrap'),
  ).toHaveCount(0);
});

for (const size of WIDTHS) {
  test(`the gift step and its photos fit at ${size.name} width`, async ({ browser }) => {
    const page = await (await browser.newContext({ viewport: size })).newPage();
    await atCheckout(page);
    await page.getByRole('checkbox', { name: /^Add gift wrap/ }).check();
    await page.getByLabel('Your message (optional)').fill('x'.repeat(150));
    expect(await sideways(page), `step at ${size.name}`).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: 'See examples: Classic Kraft' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const fit = await dialog.evaluate((node) => {
      const rect = node.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= window.innerWidth && rect.top >= 0;
    });
    expect(fit, `dialog at ${size.name}`).toBe(true);
    expect(await sideways(page), `dialog at ${size.name}`).toBeLessThanOrEqual(0);
  });
}
