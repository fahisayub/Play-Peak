import { expect, test } from '@playwright/test';
import { countOrders, stockOf } from '../support/database';
import { signUp } from '../support/people';
import { checkOut, pickFirstGame } from '../support/shopping';

test('a declined payment makes no order, keeps the stock, and keeps the cart', async ({ page }) => {
  await signUp(page);
  const slug = await pickFirstGame(page);
  const stock = await stockOf(slug);
  const orders = await countOrders();

  await checkOut(page, 'failure');
  await expect(page.getByText(/declined|did not go through|try again/i).first()).toBeVisible();

  expect(await stockOf(slug)).toBe(stock);
  expect(await countOrders()).toBe(orders);

  await page.goto('/cart');
  await expect(page.locator('main a[href^="/products/"]').first()).toBeVisible();
  await expect(page.getByText(/your cart is empty/i)).toHaveCount(0);
});
