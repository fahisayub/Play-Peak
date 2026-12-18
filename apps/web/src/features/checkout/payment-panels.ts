import type { PaymentPanel } from './checkout-types';
import { FakePanel } from './providers/fake/fake-panel';
import { RazorpayPanel } from './providers/razorpay/razorpay-panel';

/**
 * One panel per payment provider, picked by the id the API returns (docs/ARCHITECTURE.md section 3). A new gateway adds
 * its panel under `providers/<id>/` and one line here; the checkout screen does not change.
 */
export const PAYMENT_PANELS: Record<string, PaymentPanel> = {
  fake: FakePanel,
  razorpay: RazorpayPanel,
};
