import { notFound } from 'next/navigation';
import { AccountDataError } from '@/components/account-data-error';
import { Container } from '@/components/container';
import { requireUser } from '@/features/auth/server-session';
import { Confirmation } from '@/features/checkout/confirmation';
import type { OrderData } from '@/features/orders/order-types';
import { AccountDataUnavailableError, readSignedIn } from '@/lib/api/signed-in-read';
import { privatePageMetadata } from '@/lib/seo/page-metadata';

export const metadata = privatePageMetadata('Order placed');

export default async function ConfirmationPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const returnTo = `/checkout/confirmation/${orderId}`;
  await requireUser(returnTo);
  let order: OrderData | null | undefined;
  try {
    order =
      (await readSignedIn<OrderData>(`/api/v1/orders/${encodeURIComponent(orderId)}`, returnTo))
        ?.data ?? null;
  } catch (error) {
    if (!(error instanceof AccountDataUnavailableError)) throw error;
  }
  if (order === null) notFound();
  return (
    <Container className="py-8 md:py-10">
      {order ? <Confirmation order={order} /> : <AccountDataError what="your order" />}
    </Container>
  );
}
