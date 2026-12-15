import { notFound } from 'next/navigation';
import { AccountDataError } from '@/components/account-data-error';
import { Container } from '@/components/container';
import { requireUser } from '@/features/auth/server-session';
import { OrderDetail } from '@/features/orders/order-detail';
import type { OrderData } from '@/features/orders/order-types';
import { AccountDataUnavailableError, readSignedIn } from '@/lib/api/signed-in-read';
import { privatePageMetadata } from '@/lib/seo/page-metadata';

export const metadata = privatePageMetadata('Your order');

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const returnTo = `/orders/${id}`;
  await requireUser(returnTo);
  let order: OrderData | null | undefined;
  try {
    order =
      (await readSignedIn<OrderData>(`/api/v1/orders/${encodeURIComponent(id)}`, returnTo))?.data ??
      null;
  } catch (error) {
    if (!(error instanceof AccountDataUnavailableError)) throw error;
  }
  // A missing order, or one that belongs to someone else, is the same not-found page (ORD-1).
  if (order === null) notFound();
  return (
    <Container className="py-8 md:py-10">
      <h1 className="mb-2">{order ? `Order ${order.orderNumber}` : 'Your order'}</h1>
      {order ? <OrderDetail order={order} /> : <AccountDataError what="this order" />}
    </Container>
  );
}
