import type { LaunchResult, PaymentLauncher } from '../../checkout-types';

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

interface RazorpayWindow {
  open(): void;
}

interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; contact: string; email: string };
  theme: { color: string };
  handler: (response: Record<string, string>) => void;
  modal: { ondismiss: () => void; confirm_close: boolean };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayWindow;
  }
}

/** Razorpay's script is loaded only when the shopper presses Pay, never with the page (spec 007). */
function loadScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((done) => {
    const tag = document.createElement('script');
    tag.src = SCRIPT;
    tag.async = true;
    tag.onload = () => done(Boolean(window.Razorpay));
    tag.onerror = () => {
      tag.remove();
      done(false);
    };
    document.head.appendChild(tag);
  });
}

const PROOF_FIELDS = ['razorpay_payment_id', 'razorpay_order_id', 'razorpay_signature'] as const;

/** Only the three values the shop checks are passed on, whatever else the window hands over. */
function proofOf(response: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    PROOF_FIELDS.flatMap((name) => (response[name] ? [[name, response[name]]] : [])),
  );
}

/** Opens Razorpay's window and answers once: the proof if the shopper paid, or "closed" if they gave up. */
export const launchRazorpay: PaymentLauncher = async ({ clientData }) => {
  if (!(await loadScript()) || !window.Razorpay) return { kind: 'unavailable' };
  const Razorpay = window.Razorpay;
  return new Promise<LaunchResult>((done) => {
    new Razorpay({
      key: clientData.keyId ?? '',
      order_id: clientData.orderId ?? '',
      amount: Number(clientData.amountMinor),
      currency: clientData.currency ?? 'INR',
      name: clientData.name ?? '',
      description: clientData.description ?? '',
      prefill: {
        name: clientData.prefillName ?? '',
        contact: clientData.prefillContact ?? '',
        email: clientData.prefillEmail ?? '',
      },
      theme: { color: clientData.themeColor ?? '' },
      handler: (response) => done({ kind: 'proof', proof: proofOf(response) }),
      modal: { ondismiss: () => done({ kind: 'closed' }), confirm_close: true },
    }).open();
  });
};
