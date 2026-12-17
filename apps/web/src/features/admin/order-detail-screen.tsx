'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { InlineError } from '@/components/inline-error';
import { Skeleton } from '@/components/ui/skeleton';
import { apiRequest } from '@/lib/api/browser-request';
import { OrderGiftNote } from '@/features/gift/order-gift-note';
import { STATUS_LABEL } from '@/features/orders/order-status';
import { OrderAddress } from '@/features/orders/order-address';
import { OrderItems } from '@/features/orders/order-items';
import { OrderTimeline } from '@/features/orders/order-timeline';
import type { AdminOrder } from './admin-types';
import { MoveOrderButton } from './move-order-button';
import { TAP_LINK } from '@/lib/tap-target';

/** One order for the admin: items, address, customer, payment result, and one button for the next step. */
export function OrderDetailScreen({ id }: { id: string }) {
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await apiRequest<AdminOrder>('GET', `/api/v1/admin/orders/${id}`);
    if (result.ok) setOrder(result.data);
    else setError(result.message);
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <InlineError message={error} onRetry={() => void load()} />;
  if (!order) return <Skeleton className="h-64" />;
  return (
    <article className="flex flex-col gap-8" aria-labelledby="order-heading">
      <div>
        <Link href="/admin/orders" className={`${TAP_LINK} text-[0.9375rem]`}>
          All orders
        </Link>
        <h1 id="order-heading" className="mt-1">
          Order {order.orderNumber}
        </h1>
      </div>
      <div className="grid gap-8 md:grid-cols-[2fr_1fr] md:items-start">
        <div className="flex flex-col gap-8">
          {order.giftWrap ? (
            <OrderGiftNote giftWrap={order.giftWrap} currency={order.currency} forTeam />
          ) : null}
          <OrderItems order={order} />
          <OrderTimeline order={order} />
        </div>
        <aside className="flex flex-col gap-6">
          <MoveOrderButton
            order={order}
            onMoved={(next) => {
              setOrder(next);
              toast(`Order marked as ${STATUS_LABEL[next.status]}.`);
            }}
          />
          <section aria-labelledby="customer-heading">
            <h2 id="customer-heading" className="mb-2 text-xl">
              Customer
            </h2>
            <p className="font-semibold">{order.customer?.name ?? 'Closed account'}</p>
            {order.customer ? <p>{order.customer.email}</p> : null}
          </section>
          <section aria-labelledby="address-heading">
            <h2 id="address-heading" className="mb-2 text-xl">
              Send to
            </h2>
            <OrderAddress address={order.address} />
          </section>
          <section aria-labelledby="payment-heading">
            <h2 id="payment-heading" className="mb-2 text-xl">
              Payment
            </h2>
            <p>
              {order.payment.provider}: {order.payment.outcome}
            </p>
          </section>
        </aside>
      </div>
    </article>
  );
}
