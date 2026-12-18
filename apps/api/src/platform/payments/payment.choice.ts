import { createHmac } from 'node:crypto';
import type { ApiSettings } from '../../config/settings';
import { createPaymentRegistry, type PaymentRegistry } from './payment.registry';
import { createFakeProvider } from './providers/fake/fake.provider';
import { createRazorpayProvider } from './providers/razorpay/razorpay.provider';

/**
 * The payment providers that are on, by `ENABLED_PAYMENT_PROVIDERS`. A provider is one line here and its own
 * settings; checkout and orders never name one (docs/ARCHITECTURE.md §3).
 */
export function choosePaymentRegistry(settings: ApiSettings): PaymentRegistry {
  return createPaymentRegistry(settings.ENABLED_PAYMENT_PROVIDERS, {
    // The test payment signs its own webhooks with a secret derived from the sign-in secret, so none more is needed.
    fake: () =>
      createFakeProvider({
        production: settings.NODE_ENV === 'production',
        webhookSecret: createHmac('sha256', settings.BETTER_AUTH_SECRET)
          .update('fake-payment-webhook')
          .digest('hex'),
      }),
    // The settings check has already made sure all three values are there.
    razorpay: () =>
      createRazorpayProvider({
        keyId: settings.RAZORPAY_KEY_ID ?? '',
        keySecret: settings.RAZORPAY_KEY_SECRET ?? '',
        webhookSecret: settings.RAZORPAY_WEBHOOK_SECRET ?? '',
        ...(settings.RAZORPAY_API_URL ? { apiUrl: settings.RAZORPAY_API_URL } : {}),
      }),
  });
}
