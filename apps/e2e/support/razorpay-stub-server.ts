import { startRazorpayStub } from '../../api/test/razorpay-stub';
import { RAZORPAY_KEYS, STUB_PORT } from './e2e-env';

// Stands in for Razorpay during the end-to-end run, so no test ever reaches the real one.
await startRazorpayStub(RAZORPAY_KEYS.keyId, RAZORPAY_KEYS.keySecret, STUB_PORT);
