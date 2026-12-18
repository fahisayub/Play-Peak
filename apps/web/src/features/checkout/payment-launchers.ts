import type { PaymentLauncher } from './checkout-types';
import { launchRazorpay } from './providers/razorpay/razorpay-launcher';

/**
 * Providers whose payment needs a window of their own, by the id the API returns. A provider with no line here
 * (the test payment) is finished by the shop alone, and the shopper waits on the confirming page.
 */
export const PAYMENT_LAUNCHERS: Record<string, PaymentLauncher> = {
  razorpay: launchRazorpay,
};
