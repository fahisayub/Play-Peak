import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { OrderGiftNote } from '@/features/gift/order-gift-note';
import { OrderAddress } from '@/features/orders/order-address';
import { OrderItems } from '@/features/orders/order-items';
import type { OrderData } from '@/features/orders/order-types';

/** "Thank you": the order number, items, total and address, with links on. Reloading only reads it again. */
export function Confirmation({ order }: { order: OrderData }) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-1 size-8 shrink-0 text-green" aria-hidden="true" />
        <div>
          <h1>Thank you for your order</h1>
          <p className="mt-1 text-xl">
            Your order number is <strong>{order.orderNumber}</strong>.
          </p>
        </div>
      </div>
      <OrderItems order={order} />
      {order.giftWrap ? (
        <OrderGiftNote giftWrap={order.giftWrap} currency={order.currency} />
      ) : null}
      <section className="flex flex-col gap-3">
        <h2 className="text-2xl">Sent to</h2>
        <OrderAddress address={order.address} />
      </section>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="primary">
          <Link href={`/orders/${order.id}`}>View this order</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/products">Keep shopping</Link>
        </Button>
      </div>
    </div>
  );
}
