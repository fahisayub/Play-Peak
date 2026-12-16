import { expect, type Page } from '@playwright/test';
import { choose } from './dropdown';
import { ADMIN } from './e2e-env';

export const PASSWORD = 'Shopper-password-1';

/** A shopper who has never been here: signs up through the real form and lands signed in. */
export async function signUp(page: Page, name = 'Asha Rao'): Promise<string> {
  const email = `shopper-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).not.toHaveURL(/sign-up/);
  return email;
}

export async function logInAsAdmin(page: Page): Promise<void> {
  await page.goto('/log-in');
  await page.getByLabel('Email').fill(ADMIN.email);
  await page.getByLabel('Password', { exact: true }).fill(ADMIN.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).not.toHaveURL(/log-in/);
}

/** Fills the address form (in checkout or on the addresses page) and saves it. */
export async function addAddress(page: Page): Promise<void> {
  await page.getByLabel('Full name').fill('Asha Rao');
  await page.getByLabel('Phone number').fill('9876543210');
  await page.getByLabel('Address').fill('12 Park Road');
  await page.getByLabel('City').fill('Kochi');
  await choose(page, 'State', 'Kerala');
  await page.getByLabel('PIN code').fill('682001');
  await page.getByRole('button', { name: 'Save address' }).click();
}
