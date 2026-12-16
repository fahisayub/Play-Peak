import { expect, test, type Browser, type Page } from '@playwright/test';
import { PRIVATE_PAGES } from '@playpeak/shared';
import { choose } from '../support/dropdown';
import { fillLogIn, logInAsAdmin, signUp } from '../support/people';
import { checkOut, pickFirstGame } from '../support/shopping';

const NOT_FOUND = "We couldn't find that page";
const adminPages = PRIVATE_PAGES.filter((page) => page.route.startsWith('/admin'));

async function newPage(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

async function seesNotFound(page: Page, path: string): Promise<void> {
  const response = await page.goto(path);
  await expect(page.getByRole('heading', { name: NOT_FOUND })).toBeVisible();
  expect([path, response?.status()]).toEqual([path, 404]);
}

test('a visitor is sent to log in from every private page, and comes back after logging in', async ({
  browser,
}) => {
  const owner = await newPage(browser);
  const email = await signUp(owner);
  const visitor = await newPage(browser);
  for (const { sample } of PRIVATE_PAGES) {
    await visitor.goto(sample);
    await expect(visitor).toHaveURL(`/log-in?next=${encodeURIComponent(sample)}`);
  }
  await visitor.goto('/addresses');
  await fillLogIn(visitor, email, 'Shopper-password-1');
  await expect(visitor).toHaveURL(/\/addresses$/);
});

test('a shopper sees the not-found page on every admin address, and on someone else’s order', async ({
  browser,
}) => {
  const owner = await newPage(browser);
  await signUp(owner);
  await pickFirstGame(owner);
  await checkOut(owner, 'success');
  await expect(owner.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible();
  const orderPath = new URL(owner.url()).pathname.replace('/checkout/confirmation/', '/orders/');

  const other = await newPage(browser);
  await signUp(other, 'Another Person');
  for (const { sample } of adminPages) await seesNotFound(other, sample);
  await other.goto(orderPath);
  await expect(other.getByRole('heading', { name: NOT_FOUND })).toBeVisible();
  await expect(other.getByText('PP-000')).toHaveCount(0);
  await other.goto('/');
  await other.getByRole('button', { name: 'Another' }).click();
  await expect(other.getByRole('link', { name: 'Admin' })).toHaveCount(0);
});

test('an admin adds a manager from the Team screen, and the manager gets the shop work but not the team', async ({
  browser,
}) => {
  const name = `Mira Manager ${Date.now()}`;
  const managerPage = await newPage(browser);
  const email = await signUp(managerPage, name);
  await seesNotFound(managerPage, '/admin/orders');

  const admin = await newPage(browser);
  await logInAsAdmin(admin);
  await admin.goto('/admin/team');
  await admin.getByLabel('Their email').fill(email);
  await admin.getByRole('button', { name: 'Add to team' }).click();
  await expect(admin.getByRole('row', { name: new RegExp(name) })).toBeVisible();
  await expect(admin.getByText(`made ${name} a manager`)).toBeVisible();

  await managerPage.goto('/admin');
  await expect(managerPage).toHaveURL(/\/admin\/orders$/);
  const menu = managerPage.getByRole('navigation', { name: 'Admin' });
  for (const label of ['Products', 'Categories', 'Orders', 'Reviews', 'Customers'])
    await expect(menu.getByRole('link', { name: label })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Team' })).toHaveCount(0);
  await seesNotFound(managerPage, '/admin/team');

  await choose(admin, `Role for ${name}`, 'Admin');
  await expect(admin.getByText(`made ${name} an admin`)).toBeVisible();
  await managerPage.goto('/admin/team');
  await expect(managerPage.getByRole('heading', { name: 'Team', level: 1 })).toBeVisible();

  await admin
    .getByRole('row', { name: new RegExp(name) })
    .getByRole('button', { name: 'Remove' })
    .click();
  await admin.getByRole('button', { name: 'Remove', exact: true }).last().click();
  await expect(admin.getByRole('row', { name: new RegExp(name) })).toHaveCount(0);
  await seesNotFound(managerPage, '/admin/orders');
  await managerPage.goto('/cart');
  await expect(managerPage).toHaveURL(/\/cart$/);
});

test('an admin cannot change their own role, and the sidebar becomes a menu on a phone', async ({
  browser,
}) => {
  const admin = await (
    await browser.newContext({ viewport: { width: 375, height: 800 } })
  ).newPage();
  await logInAsAdmin(admin);
  await admin.goto('/admin/team');
  await expect(admin.getByRole('combobox', { name: /Role for e2e/i })).toHaveCount(0);
  await expect(admin.getByRole('navigation', { name: 'Admin' })).toBeHidden();
  await admin.getByRole('button', { name: 'Admin menu' }).click();
  await admin.getByRole('dialog').getByRole('link', { name: 'Reviews' }).click();
  await expect(admin).toHaveURL(/\/admin\/reviews$/);
  await expect(admin.getByRole('dialog')).toHaveCount(0);
});

test('logging in again as a shopper after being refused still works (no redirect loop)', async ({
  browser,
}) => {
  const shopper = await newPage(browser);
  const email = await signUp(shopper);
  const second = await newPage(browser);
  await second.goto('/admin/orders');
  await expect(second).toHaveURL(/log-in\?next=%2Fadmin%2Forders/);
  await fillLogIn(second, email, 'Shopper-password-1');
  await expect(second.getByRole('heading', { name: NOT_FOUND })).toBeVisible();
});
