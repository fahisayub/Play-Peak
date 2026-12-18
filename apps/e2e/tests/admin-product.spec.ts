import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { choose } from '../support/dropdown';
import { logInAsAdmin } from '../support/people';

test('an admin adds a product with a picture and it appears on the store', async ({ page }) => {
  const name = `E2E Tower Game ${Date.now()}`;
  await logInAsAdmin(page);
  await page.goto('/admin/products/new');

  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Brand').fill('Test Makers');
  await page.getByLabel('SKU').fill(`E2E-${Date.now()}`);
  await choose(page, 'Category', 0);
  await page.getByLabel('Description').fill('A stacking game made by the end-to-end test.');
  await page.getByLabel('Age on the box').fill('8');
  await page.getByLabel('Fewest players').fill('2');
  await page.getByLabel('Most players').fill('4');
  await page.getByLabel('Shortest play (minutes)').fill('15');
  await page.getByLabel('Longest play (minutes)').fill('30');
  await page.getByLabel('Price (₹)').fill('499');
  await page.getByLabel('Stock').fill('7');
  await page
    .locator('input[type="file"]')
    .setInputFiles(resolve(import.meta.dirname, '../support/fixtures/blue-square.png'));
  await expect(page.getByRole('button', { name: 'Remove' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Add product' }).click();
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeVisible();

  // An admin can change the stock of a saved game, and it is what the form shows afterwards.
  await page.getByLabel('Stock').fill('12');
  const [patched] = await Promise.all([
    page.waitForResponse(
      (r) => r.request().method() === 'PATCH' && r.url().includes('/admin/products/'),
    ),
    page.getByRole('button', { name: 'Save changes' }).click(),
  ]);
  expect(patched.status()).toBe(200);
  await page.reload();
  await expect(page.getByLabel('Stock')).toHaveValue('12');

  await page.goto(`/products?q=${encodeURIComponent(name)}`);
  const card = page.locator('main a[href^="/products/"]', { hasText: name }).first();
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByText('₹499').first()).toBeVisible();
});
