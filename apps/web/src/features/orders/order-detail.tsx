import { formatDate, canCancelOrder, paidByLine } from '@playpeak/shared';
import { OrderGiftNote } from '@/features/gift/order-gift-note';
import { CancelOrderButton } from './cancel-order-button';
import { OrderAddress } from './order-address';
import { OrderItems } from './order-items';
import { OrderTimeline } from './order-timeline';
import type { OrderData } from './order-types';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-2xl">{title}</h2>
      {children}
    </section>
  );
}

/** The whole order: progress, items at the prices paid, address, and "Cancel order" while it is Placed. */
export function OrderDetail({ order }: { order: OrderData }) {
  return (
    <div className="flex flex-col gap-8">
      <p className="text-ink-soft">
        Placed {formatDate(order.createdAt)}
        {paidByLine(order.paymentMethod) ? `. ${paidByLine(order.paymentMethod)}.` : ''}
      </p>
      {order.refund ? (
        <p role="status" className="font-semibold">
          {order.refund.status === 'pending'
            ? 'Your refund is on its way. It can take a few days to reach your account.'
            : 'Your refund has been sent. It can take a few days to reach your account.'}
        </p>
      ) : null}
      <Section title="Progress">
        <OrderTimeline order={order} />
      </Section>
      <Section title="Items">
        <OrderItems order={order} reviewLinks />
      </Section>
      {order.giftWrap ? (
        <OrderGiftNote giftWrap={order.giftWrap} currency={order.currency} />
      ) : null}
      <Section title="Sent to">
        <OrderAddress address={order.address} />
      </Section>
      {canCancelOrder(order.status) ? (
        <div>
          <CancelOrderButton orderId={order.id} orderNumber={order.orderNumber} />
        </div>
      ) : null}
    </div>
  );
}
