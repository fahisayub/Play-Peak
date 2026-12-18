import { expect, type Page } from '@playwright/test';
import { addAddress } from './people';

/** The home picker: age 8+ and 3 to 4 players, then the first game in the results. Returns its slug. */
export async function pickFirstGame(page: Page): Promise<string> {
  await page.goto('/');
  await page.getByRole('button', { name: /8\+/ }).click();
  await page.getByRole('button', { name: '3 to 4' }).click();
  await page.getByRole('link', { name: 'Show games' }).click();
  // The first visit to a page can take a while while the dev server builds it.
  await expect(page).toHaveURL(/age=8/, { timeout: 30_000 });
  await page.locator('main a[href^="/products/"]').first().click();
  await expect(page).toHaveURL(/\/products\/[^/?]+$/);
  return new URL(page.url()).pathname.split('/').pop()!;
}

/** From a product page: add one to the cart and go to checkout with an address saved. */
export async function reachCheckout(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText('Added to your cart.').first()).toBeVisible();
  await page.goto('/cart');
  await page.getByRole('link', { name: 'Check out' }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  await addAddress(page);
  await expect(page.getByText('12 Park Road').first()).toBeVisible();
}

/** From a product page: add one to the cart, go to checkout, add an address and pay with the test payment. */
export async function checkOut(page: Page, simulate: 'success' | 'failure'): Promise<void> {
  await reachCheckout(page);
  await page.getByLabel(simulate === 'success' ? 'Simulate success' : 'Simulate failure').check();
  await page.getByRole('button', { name: /^Pay/ }).click();
}

/** The same, paying with Razorpay's window (which the test stands in for). The Pay button is pressed by the caller. */
export async function reachRazorpayCheckout(page: Page): Promise<void> {
  await reachCheckout(page);
  await page.getByRole('radio', { name: 'UPI, cards and net banking' }).check();
  await expect(page.getByText('Test payment. No money is taken.')).toBeVisible();
}
