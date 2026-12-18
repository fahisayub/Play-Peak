import type { Page } from '@playwright/test';
import { STUB_URL } from './e2e-env';

/** What the pretend Razorpay window does when it opens. */
export type WindowBehaviour = 'pay' | 'close' | 'pay-silently';

/**
 * Razorpay's real window is a script from their servers, which no test may reach. This stands in for it: when it
 * opens it can pay (a payment appears at the stand-in Razorpay and the shop's handler is called with the signed
 * proof, as the real window does), be closed by the shopper, or pay without this browser ever hearing about it,
 * as when a tab is closed at the wrong moment.
 */
export async function standInForRazorpayWindow(
  page: Page,
  behaviour: WindowBehaviour,
): Promise<void> {
  await page.addInitScript(
    (mode) => void ((window as { __razorpayMode?: string }).__razorpayMode = mode),
    behaviour,
  );
  await page.route('https://checkout.razorpay.com/v1/checkout.js', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
        window.Razorpay = function (options) { this.options = options; };
        window.Razorpay.prototype.open = async function () {
          var mode = window.__razorpayMode || 'pay';
          if (mode === 'close') { this.options.modal.ondismiss(); return; }
          var response = await fetch('${STUB_URL}/__control/pay', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ orderId: this.options.order_id, status: 'captured' }),
          });
          var proof = await response.json();
          window.__razorpayPaid = true;
          if (mode === 'pay') this.options.handler(proof);
        };
      `,
    }),
  );
}

/** Changes what the window does the next time it opens, on a page that is already showing. */
export async function setWindowBehaviour(page: Page, behaviour: WindowBehaviour): Promise<void> {
  await page.evaluate(
    (mode) => void ((window as { __razorpayMode?: string }).__razorpayMode = mode),
    behaviour,
  );
}

/** Waits until the stand-in window has made its payment at the stand-in Razorpay (so leaving the page cannot cut it off). */
export async function waitForWindowPayment(page: Page): Promise<void> {
  await page.waitForFunction(
    () => (window as { __razorpayPaid?: boolean }).__razorpayPaid === true,
  );
}
