'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  can,
  formatDate,
  formatMinor,
  PAYMENT_STATUS_WORDS,
  paymentMethodName,
} from '@playpeak/shared';
import { InlineError } from '@/components/inline-error';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useSession } from '@/features/auth/use-session';
import { apiRequest } from '@/lib/api/browser-request';
import { TAP_LINK } from '@/lib/tap-target';
import type { AdminPayment } from './admin-types';
import { EVENT_WORDS } from './payment-labels';

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
      <dt className="font-semibold sm:w-48 sm:shrink-0">{label}</dt>
      <dd className="break-all">{value}</dd>
    </div>
  );
}

function Timeline({ payment }: { payment: AdminPayment }) {
  return (
    <ol className="flex flex-col gap-3" aria-label="What happened">
      {payment.timeline.map((line, index) => (
        <li key={`${line.at}-${index}`} className="flex flex-col">
          <span className="font-semibold">{EVENT_WORDS[line.event] ?? line.event}</span>
          <span className="text-[0.9375rem] text-ink-soft">
            {formatDate(line.at)}
            {line.by ? `, by ${line.by}` : ''}
          </span>
          {line.note ? <span>{line.note}</span> : null}
        </li>
      ))}
    </ol>
  );
}

function Actions({
  payment,
  onDone,
}: {
  payment: AdminPayment;
  onDone: (next: AdminPayment) => void;
}) {
  const session = useSession();
  const mayRefund = session.status === 'signed-in' && can(session.user.role, 'payments:refund');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string>();

  async function run(path: string, done: string) {
    setBusy(path);
    const result = await apiRequest<AdminPayment>(
      'POST',
      `/api/v1/admin/payments/${payment.id}/${path}`,
    );
    setBusy(null);
    if (!result.ok) return setError(result.message);
    setError(undefined);
    onDone(result.data);
    toast(done);
  }

  return (
    <div className="flex flex-col gap-3">
      {payment.canCheck ? (
        <Button
          type="button"
          variant="secondary"
          loading={busy === 'check'}
          onClick={() => run('check', 'Checked.')}
        >
          Check with the provider now
        </Button>
      ) : null}
      {payment.canRetryRefund && mayRefund ? (
        <Button
          type="button"
          variant="primary"
          loading={busy === 'refund-retry'}
          onClick={() => run('refund-retry', 'Refund tried again.')}
        >
          Try the refund again
        </Button>
      ) : null}
      {payment.canRetryRefund && !mayRefund ? (
        <p>Only an admin can send the refund again.</p>
      ) : null}
      {error ? <InlineError message={error} /> : null}
    </div>
  );
}

/** One payment for staff: the money, the ids to find it in the provider's dashboard, and what happened. */
export function PaymentDetailScreen({ id }: { id: string }) {
  const [payment, setPayment] = useState<AdminPayment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const result = await apiRequest<AdminPayment>('GET', `/api/v1/admin/payments/${id}`);
    if (result.ok) setPayment(result.data);
    else setError(result.message);
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <InlineError message={error} onRetry={() => void load()} />;
  if (!payment) return <Skeleton className="h-64" />;
  return (
    <article className="flex flex-col gap-8" aria-labelledby="payment-heading">
      <div>
        <Link href="/admin/payments" className={`${TAP_LINK} text-[0.9375rem]`}>
          All payments
        </Link>
        <h1 id="payment-heading" className="mt-1">
          {formatMinor(payment.amountMinor, payment.currency)},{' '}
          {PAYMENT_STATUS_WORDS[payment.status]}
        </h1>
      </div>
      <div className="grid gap-8 md:grid-cols-[2fr_1fr] md:items-start">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="details-heading" className="flex flex-col gap-3">
            <h2 id="details-heading" className="text-xl">
              Details
            </h2>
            <dl className="flex flex-col gap-3">
              <Row
                label="Shopper"
                value={
                  payment.customer
                    ? `${payment.customer.name}, ${payment.customer.email}`
                    : 'Closed account'
                }
              />
              <Row
                label="Order"
                value={
                  payment.order ? (
                    <Link href={`/admin/orders/${payment.order.id}`} className={TAP_LINK}>
                      {payment.order.orderNumber}
                    </Link>
                  ) : (
                    'No order was made'
                  )
                }
              />
              <Row
                label="How it was paid"
                value={paymentMethodName(payment.method) ?? 'Not known'}
              />
              <Row label="Provider" value={payment.provider} />
              <Row label="Provider order id" value={payment.providerRef ?? 'None'} />
              <Row label="Provider payment id" value={payment.providerPaymentRef ?? 'None'} />
              {payment.refundRef ? (
                <Row label="Provider refund id" value={payment.refundRef} />
              ) : null}
              {payment.failureReason ? (
                <Row label="Why it did not complete" value={payment.failureReason} />
              ) : null}
            </dl>
          </section>
          <section aria-labelledby="items-heading" className="flex flex-col gap-3">
            <h2 id="items-heading" className="text-xl">
              Games
            </h2>
            <ul className="flex flex-col gap-1">
              {payment.items.map((item) => (
                <li key={item.name}>
                  {item.quantity} × {item.name}, {formatMinor(item.priceMinor, payment.currency)}{' '}
                  each
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="flex flex-col gap-6">
          <Actions payment={payment} onDone={setPayment} />
          <section aria-labelledby="timeline-heading" className="flex flex-col gap-3">
            <h2 id="timeline-heading" className="text-xl">
              What happened
            </h2>
            <Timeline payment={payment} />
          </section>
        </aside>
      </div>
    </article>
  );
}
