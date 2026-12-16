import { expect, type Page } from '@playwright/test';

/** Opens the drop-down with this label and picks one option (the list is the site's own, not the browser's). */
export async function choose(page: Page, label: string, option: string | number): Promise<void> {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible();
  await (
    typeof option === 'number' ? options.nth(option) : options.filter({ hasText: option }).first()
  ).click();
}
