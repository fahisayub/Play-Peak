import Link from 'next/link';
import { formatDate, PAYMENT_STATUS_WORDS, paymentMethodName } from '@playpeak/shared';
import { TAP_LINK } from '@/lib/tap-target';
import type { AdminOrder } from './admin-types';

/** How the order was paid and whether money went back, with a link to the payment (spec 007, RZP-11). */
export function OrderPaymentBlock({ order }: { order: AdminOrder }) {
  const { payment } = order;
  return (
    <section aria-labelledby="payment-heading">
      <h2 id="payment-heading" className="mb-2 text-xl">
        Payment
      </h2>
      <dl className="flex flex-col gap-1">
        <div>
          <dt className="inline font-semibold">Provider: </dt>
          <dd className="inline">{payment.provider}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">How: </dt>
          <dd className="inline">{paymentMethodName(payment.method) ?? 'Not known'}</dd>
        </div>
        <div>
          <dt className="inline font-semibold">Status: </dt>
          <dd className="inline">
            {payment.status ? PAYMENT_STATUS_WORDS[payment.status] : payment.outcome}
          </dd>
        </div>
        {payment.refundedAt ? (
          <div>
            <dt className="inline font-semibold">Refunded: </dt>
            <dd className="inline">{formatDate(payment.refundedAt)}</dd>
          </div>
        ) : null}
      </dl>
      <Link href={`/admin/payments/${payment.paymentId}`} className={TAP_LINK}>
        Open the payment
      </Link>
    </section>
  );
}
