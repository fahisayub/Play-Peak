import { expect, test, type Page } from '@playwright/test';
import { countOrders, stockOf, withDatabase } from '../support/database';
import { logInAsAdmin, signUp } from '../support/people';
import {
  setWindowBehaviour,
  standInForRazorpayWindow,
  waitForWindowPayment,
} from '../support/razorpay-window';
import { pickFirstGame, reachRazorpayCheckout } from '../support/shopping';

const pay = (page: Page) => page.getByRole('button', { name: /^Pay/ }).click();

test('closing the window charges nothing, and pressing Pay again reopens the same payment', async ({
  page,
}) => {
  await standInForRazorpayWindow(page, 'close');
  await signUp(page);
  const slug = await pickFirstGame(page);
  const before = await stockOf(slug);
  const orders = await countOrders();

  await reachRazorpayCheckout(page);
  await pay(page);
  await expect(page.getByText(/You closed the payment window/)).toBeVisible();
  expect(await countOrders()).toBe(orders);

  await setWindowBehaviour(page, 'pay');
  await pay(page);
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible({
    timeout: 30_000,
  });
  expect(await stockOf(slug)).toBe((before ?? 0) - 1);
  expect(await countOrders()).toBe(orders + 1);
  const payments = await withDatabase((db) =>
    db.collection('payments').countDocuments({ status: 'completed', provider: 'razorpay' }),
  );
  expect(payments).toBeGreaterThanOrEqual(1);
});

test('a payment made while the tab was closed still becomes one order', async ({ page }) => {
  await standInForRazorpayWindow(page, 'pay-silently');
  await signUp(page);
  const slug = await pickFirstGame(page);
  const before = await stockOf(slug);
  const orders = await countOrders();

  await reachRazorpayCheckout(page);
  await pay(page);
  await waitForWindowPayment(page);
  // Razorpay took the money but this browser never heard: the shopper comes back later.
  await expect
    .poll(() =>
      withDatabase((db) => db.collection('payments').countDocuments({ status: 'pending' })),
    )
    .toBeGreaterThan(0);
  await page.goto('/checkout');
  await expect(page.getByText(/still confirming a payment you started/)).toBeVisible();
  await page.getByRole('link', { name: 'Check on it' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible({
    timeout: 40_000,
  });
  expect(await stockOf(slug)).toBe((before ?? 0) - 1);
  expect(await countOrders()).toBe(orders + 1);
});

test('cancelling a paid order puts the game back and says the refund is on its way', async ({
  page,
}) => {
  await standInForRazorpayWindow(page, 'pay');
  await signUp(page);
  const slug = await pickFirstGame(page);
  const before = await stockOf(slug);
  await reachRazorpayCheckout(page);
  await pay(page);
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible({
    timeout: 30_000,
  });

  await page.goto('/orders');
  await page.locator('main a[href^="/orders/"]').first().click();
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel order' }).click();
  await expect(page.getByText(/refund (is on its way|has been sent)/)).toBeVisible();
  expect(await stockOf(slug)).toBe(before);
});

test('an admin finds the payment and cancels the order with a refund', async ({
  page,
  browser,
}) => {
  await standInForRazorpayWindow(page, 'pay');
  await signUp(page);
  const slug = await pickFirstGame(page);
  const before = await stockOf(slug);
  await reachRazorpayCheckout(page);
  await pay(page);
  await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible({
    timeout: 30_000,
  });
  await page.goto('/orders');
  const orderNumber = (await page
    .getByText(/PP-\d{6}/)
    .first()
    .textContent())!.match(/PP-\d{6}/)![0];

  const staff = await (await browser.newContext()).newPage();
  await logInAsAdmin(staff);
  await staff.goto('/admin/payments');
  await staff.getByRole('textbox', { name: 'Search' }).fill(orderNumber);
  await staff
    .getByRole('region', { name: 'Payments' })
    .getByRole('button', { name: 'Search' })
    .click();
  await staff.getByRole('table', { name: 'Payments' }).getByRole('link').first().click();
  await expect(staff.getByRole('heading', { name: /Paid/ })).toBeVisible();
  await staff.getByRole('link', { name: orderNumber }).click();
  await staff.getByRole('button', { name: 'Cancel and refund' }).click();
  await staff
    .getByRole('textbox', { name: 'Why are you cancelling?' })
    .fill('Packing found a damaged box');
  await staff
    .getByRole('dialog')
    .getByRole('button', { name: /^Cancel and refund/ })
    .click();
  await expect(staff.getByText('Cancelled').first()).toBeVisible();
  await staff.getByRole('link', { name: 'Open the payment' }).click();
  await expect(staff.getByRole('heading', { name: /Refunded/ })).toBeVisible();
  await expect(staff.getByText('Packing found a damaged box')).toBeVisible();
  expect(await stockOf(slug)).toBe(before);

  await page.reload();
  await page.locator('main a[href^="/orders/"]').first().click();
  await expect(page.getByText(/refund (is on its way|has been sent)/)).toBeVisible();
});

test('a second shopper cannot buy the last game while the first is paying for it', async ({
  page,
  browser,
}) => {
  await standInForRazorpayWindow(page, 'close');
  await signUp(page);
  const slug = await pickFirstGame(page);
  const before = await stockOf(slug);
  await withDatabase((db) =>
    db.collection('products').updateOne({ slug }, { $set: { stock: 1, holds: [] } }),
  );
  try {
    await reachRazorpayCheckout(page);
    await pay(page);
    await expect(page.getByText(/You closed the payment window/)).toBeVisible();

    const other = await (await browser.newContext()).newPage();
    await signUp(other, 'Ben Rao');
    await other.goto(`/products/${slug}`);
    // Units being paid for count as taken, so the game shows as out of stock until the first shopper finishes or
    // time runs out.
    await expect(other.getByText('Out of stock').first()).toBeVisible();
    await expect(other.getByRole('button', { name: 'Add to cart' })).toHaveCount(0);
  } finally {
    // The database is shared by the tests that follow: give back the stock and let go of the hold.
    await withDatabase(async (db) => {
      await db
        .collection('products')
        .updateOne({ slug }, { $set: { stock: before ?? 20, holds: [] } });
      await db
        .collection('payments')
        .updateMany({ status: 'pending' }, { $set: { status: 'failed' } });
    });
  }
});
