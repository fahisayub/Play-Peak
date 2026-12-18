// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { launchRazorpay } from './razorpay-launcher';

type Options = {
  key: string;
  order_id: string;
  amount: number;
  prefill: Record<string, string>;
  handler: (response: Record<string, string>) => void;
  modal: { ondismiss: () => void };
};

const clientData = {
  keyId: 'rzp_test_x',
  orderId: 'order_1',
  amountMinor: '50000',
  currency: 'INR',
  name: 'Play Peak',
  description: '1 game',
  prefillName: 'Asha',
  prefillContact: '9876543210',
  prefillEmail: 'asha@example.com',
  themeColor: '#f7d21a',
};

function fakeRazorpay(act: (options: Options) => void) {
  const seen: Options[] = [];
  window.Razorpay = class {
    constructor(private readonly options: Options) {
      seen.push(options);
    }
    open() {
      act(this.options);
    }
  } as unknown as typeof window.Razorpay;
  return seen;
}

afterEach(() => {
  delete window.Razorpay;
  document.head.innerHTML = '';
});

describe('the Razorpay launcher', () => {
  it('opens the window with the order, amount and prefilled details, and answers with only the three proof values', async () => {
    const seen = fakeRazorpay((options) =>
      options.handler({
        razorpay_payment_id: 'pay_1',
        razorpay_order_id: 'order_1',
        razorpay_signature: 'sig',
        something_else: 'ignored',
      }),
    );
    const result = await launchRazorpay({ paymentId: 'p', clientData });
    expect(result).toEqual({
      kind: 'proof',
      proof: {
        razorpay_payment_id: 'pay_1',
        razorpay_order_id: 'order_1',
        razorpay_signature: 'sig',
      },
    });
    expect(seen[0]).toMatchObject({
      key: 'rzp_test_x',
      order_id: 'order_1',
      amount: 50000,
      prefill: { name: 'Asha', contact: '9876543210', email: 'asha@example.com' },
    });
  });

  it('answers "closed" when the shopper closes the window', async () => {
    fakeRazorpay((options) => options.modal.ondismiss());
    expect(await launchRazorpay({ paymentId: 'p', clientData })).toEqual({ kind: 'closed' });
  });

  it('loads Razorpay’s script only when asked, and says "unavailable" when it cannot load', async () => {
    expect(document.querySelector('script')).toBeNull();
    const pending = launchRazorpay({ paymentId: 'p', clientData });
    const tag = document.querySelector('script');
    expect(tag?.src).toBe('https://checkout.razorpay.com/v1/checkout.js');
    tag?.dispatchEvent(new Event('error'));
    expect(await pending).toEqual({ kind: 'unavailable' });
    expect(document.querySelector('script')).toBeNull();
  });

  it('opens once the script has loaded', async () => {
    const pending = launchRazorpay({ paymentId: 'p', clientData });
    fakeRazorpay((options) => options.modal.ondismiss());
    document.querySelector('script')?.dispatchEvent(new Event('load'));
    expect(await pending).toEqual({ kind: 'closed' });
    vi.restoreAllMocks();
  });
});
