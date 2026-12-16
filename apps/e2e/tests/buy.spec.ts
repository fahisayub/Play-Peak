import { expect, test } from '@playwright/test';
import { signUp } from '../support/people';
import { checkOut, pickFirstGame } from '../support/shopping';
import { stockOf } from '../support/database';

test('a shopper filters, buys a game, and sees stock drop and the order in history', async ({
  page,
}) => {
  await signUp(page);
  const slug = await pickFirstGame(page);
  const before = await stockOf(slug);

  await checkOut(page, 'success');
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();
  await expect(page.getByText('PP-000001')).toBeVisible();

  expect(await stockOf(slug)).toBe((before ?? 0) - 1);

  await page.goto('/orders');
  await expect(page.getByText('PP-000001')).toBeVisible();
  await expect(page.getByText('Placed').first()).toBeVisible();
});
