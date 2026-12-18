'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { readPaymentStatus } from './checkout-requests';
import type { PaymentState } from './checkout-types';

const POLL_MS = 3_000;
const SLOW_AFTER_MS = 60_000;

const ENDINGS: Partial<
  Record<PaymentState, { message: string; link: { label: string; href: string } }>
> = {
  failed: {
    message: 'The payment did not go through. Nothing was charged.',
    link: { label: 'Back to checkout', href: '/checkout' },
  },
  refund_pending: {
    message:
      'A game sold out while you were paying. Your payment is being returned, and no order was made.',
    link: { label: 'Back to cart', href: '/cart' },
  },
  refunded: {
    message:
      'A game sold out while you were paying. Your payment was returned, and no order was made.',
    link: { label: 'Back to cart', href: '/cart' },
  },
};

/**
 * "Confirming your payment." Asks every few seconds until the payment completes (then opens the order) or ends.
 * After a minute it says it is taking longer, and keeps checking (docs/SCREENS.md, Payment confirming).
 */
export function PaymentConfirming({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [state, setState] = useState<PaymentState>('pending');
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    let stopped = false;
    const started = Date.now();
    async function check() {
      const result = await readPaymentStatus(paymentId);
      if (stopped) return;
      if (result.ok && result.data.status === 'completed' && result.data.orderId) {
        return router.replace(`/checkout/confirmation/${result.data.orderId}`);
      }
      if (result.ok) setState(result.data.status);
      if (Date.now() - started > SLOW_AFTER_MS) setSlow(true);
      if (!result.ok || result.data.status === 'pending') timer = setTimeout(check, POLL_MS);
    }
    let timer = setTimeout(check, 0);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [paymentId, router]);

  const ending = ENDINGS[state];
  if (ending) {
    return (
      <div className="flex flex-col items-start gap-5" role="status">
        <p className="text-xl">{ending.message}</p>
        <Button asChild variant="secondary">
          <Link href={ending.link.href}>{ending.link.label}</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-4" role="status">
      <p className="flex items-center gap-3 text-xl">
        <Loader2 className="size-6 animate-spin" aria-hidden="true" />
        Confirming your payment.
      </p>
      {slow ? (
        <p>
          This is taking longer than usual. Your order will appear in your{' '}
          <Link href="/orders">order history</Link> once confirmed.
        </p>
      ) : null}
    </div>
  );
}
