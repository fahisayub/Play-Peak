import { expect, test } from '@playwright/test';
import { stockOf } from '../support/database';
import { signUp } from '../support/people';
import { standInForRazorpayWindow } from '../support/razorpay-window';
import { pickFirstGame, reachRazorpayCheckout } from '../support/shopping';

test('a shopper pays in the Razorpay window, gets the order, and sees how it was paid', async ({
  page,
}) => {
  await standInForRazorpayWindow(page, 'pay');
  await signUp(page);
  const slug = await pickFirstGame(page);
  const before = await stockOf(slug);

  await reachRazorpayCheckout(page);
  await page.getByRole('button', { name: /^Pay/ }).click();
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible({
    timeout: 30_000,
  });
  expect(await stockOf(slug)).toBe((before ?? 0) - 1);

  await page.goto('/orders');
  await page.locator('main a[href^="/orders/"]').first().click();
  await expect(page.getByText('Paid by UPI')).toBeVisible();
  await expect(page.getByText(/pay_|rzp_/)).toHaveCount(0);
});
