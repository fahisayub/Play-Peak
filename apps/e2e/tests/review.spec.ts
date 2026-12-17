import { expect, test } from '@playwright/test';
import { logInAsAdmin, signUp } from '../support/people';
import { checkOut, pickFirstGame } from '../support/shopping';

test('a delivered order can be reviewed, and the review shows once an admin publishes it', async ({
  browser,
}) => {
  const shopperPage = await (await browser.newContext()).newPage();
  const adminPage = await (await browser.newContext()).newPage();

  await signUp(shopperPage, 'Meera Nair');
  const slug = await pickFirstGame(shopperPage);
  await checkOut(shopperPage, 'success');
  const orderNumber = (
    await shopperPage
      .getByText(/PP-\d{6}/)
      .first()
      .innerText()
  ).match(/PP-\d{6}/)![0];

  await logInAsAdmin(adminPage);
  await adminPage.goto('/admin/orders');
  await adminPage
    .getByRole('link', { name: new RegExp(orderNumber) })
    .first()
    .click();
  for (const next of ['Packed', 'Shipped', 'Delivered']) {
    await adminPage.getByRole('button', { name: `Mark as ${next}` }).click();
    await expect(adminPage.getByText(next, { exact: true }).first()).toBeVisible();
  }

  await shopperPage.goto(`/products/${slug}#reviews`);
  // Tap the visible star, as a person does. The radio itself is hidden, and Safari does not click a hidden input.
  await shopperPage
    .locator('label')
    .filter({ hasText: /^5 stars?$/i })
    .click();
  await expect(shopperPage.getByRole('radio', { name: /5 stars?/i })).toBeChecked();
  await shopperPage.getByLabel('Title (optional)').fill('Great fun');
  await shopperPage.getByLabel('Your review (optional)').fill('We played it all weekend.');
  await shopperPage.getByRole('button', { name: /send|submit|post/i }).click();
  await expect(shopperPage.getByText(/waiting|checked|approval/i).first()).toBeVisible();

  await adminPage.goto('/admin/reviews');
  await adminPage.getByRole('button', { name: 'Publish' }).first().click();
  await expect(adminPage.getByRole('button', { name: 'Publish' })).toHaveCount(0);

  await shopperPage.reload();
  await expect(shopperPage.getByText('Great fun').first()).toBeVisible();
  await expect(shopperPage.getByText('Meera').first()).toBeVisible();
  await expect(shopperPage.getByText(/5 out of 5/).first()).toBeVisible();
});
