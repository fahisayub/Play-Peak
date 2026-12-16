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
  const orderNumber = (await page
    .getByText(/PP-\d{6}/)
    .first()
    .textContent())!.match(/PP-\d{6}/)![0];

  expect(await stockOf(slug)).toBe((before ?? 0) - 1);

  await page.goto('/orders');
  await expect(page.getByText(orderNumber)).toBeVisible();
  await expect(page.getByText('Placed').first()).toBeVisible();
});
