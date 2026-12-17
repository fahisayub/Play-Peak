import type { Browser, BrowserContextOptions } from '@playwright/test';
import { withDatabase } from './database';
import { logInAsAdmin, signUp } from './people';
import { checkOut, pickFirstGame } from './shopping';
import type { Ids } from './responsive-routes';

type State = NonNullable<BrowserContextOptions['storageState']>;

/** What the responsive test needs: the ids of real things, and a signed-in shopper and admin to open pages with. */
export interface Shop {
  ids: Ids;
  shopper: State;
  admin: State;
}

/**
 * A shopper with a finished order, a second game waiting in the cart and a saved address, plus an admin, so that
 * the cart, checkout, order and admin screens all have something on them. Done once, at a laptop size.
 */
export async function prepareShop(browser: Browser): Promise<Shop> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await signUp(page);
  const slug = await pickFirstGame(page);
  await checkOut(page, 'success');
  await page.waitForURL(/\/checkout\/confirmation\/[^/?]+/, { timeout: 60_000 });
  const orderId = new URL(page.url()).pathname.split('/').pop()!;
  await page.goto(`/products/${slug}`);
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByText('Added to your cart.').first().waitFor();
  const shopper = await context.storageState();
  await context.close();

  const adminContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await logInAsAdmin(await adminContext.newPage());
  const admin = await adminContext.storageState();
  await adminContext.close();

  const found = await withDatabase(async (db) => ({
    productId: String((await db.collection('products').findOne({ slug }))!._id),
    paymentId: String(
      (await db.collection('payments').find().sort({ _id: -1 }).limit(1).next())!._id,
    ),
  }));
  return { ids: { slug, orderId, ...found }, shopper, admin };
}
