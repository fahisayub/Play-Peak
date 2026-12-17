import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { problemsOn } from '../support/responsive';
import { ROUTES } from '../support/responsive-routes';

/** The checks themselves: a page that breaks each rule must be caught, and every screen must be on the route list. */

const BROKEN = {
  wide: '<div style="width:2000px;height:20px;background:red">too wide</div>',
  tinyButton: '<button style="width:10px;height:10px">x</button>',
  smallField: '<input style="font-size:12px;width:200px;height:44px">',
  pinned:
    '<div style="position:fixed;bottom:0;left:0;right:0;height:45vh;background:#ccc">bar</div>',
  cutOff:
    '<div style="height:20px;overflow:hidden;width:100px">a long text that does not fit in the little box at all, it goes on and on</div>',
};

for (const [name, html] of Object.entries(BROKEN)) {
  test(`the check catches: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.setContent(`<!doctype html><body style="margin:0">${html}</body>`);
    expect((await problemsOn(page, 390)).length).toBeGreaterThan(0);
  });
}

test('the check passes a page that follows the standard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent(
    '<!doctype html><body style="margin:0"><main><p style="font-size:16px">Hello</p><button style="min-width:48px;min-height:48px">Ok</button><input style="font-size:16px;height:48px"></main></body>',
  );
  expect(await problemsOn(page, 390)).toEqual([]);
});

/** Every `page.tsx` under apps/web/src/app, as a route pattern: `(group)` folders are not part of the address. */
function pagePatterns(folder: string, found: string[] = []): string[] {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const full = join(folder, entry.name);
    if (entry.isDirectory()) pagePatterns(full, found);
    else if (entry.name === 'page.tsx') found.push(full);
  }
  return found;
}

test('every screen in the app is on the route list, and the list has no screen that does not exist', () => {
  const app = resolve(import.meta.dirname, '../../web/src/app');
  const real = pagePatterns(app)
    .map((file) =>
      relative(app, file)
        .replace(/\/?page\.tsx$/, '')
        .replace(/\([^)]*\)\//g, ''),
    )
    .map((path) => `/${path}`);
  const listed = ROUTES.filter((route) => !route.extra).map((route) => route.pattern);
  expect([...new Set(real)].sort()).toEqual([...new Set(listed)].sort());
});
