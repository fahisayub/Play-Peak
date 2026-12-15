import { Container } from '@/components/container';
import { requireUser } from '@/features/auth/server-session';
import { PaymentConfirming } from '@/features/checkout/payment-confirming';
import { privatePageMetadata } from '@/lib/seo/page-metadata';

export const metadata = privatePageMetadata('Confirming your payment');

export default async function ProcessingPage({
  params,
}: {
  params: Promise<{ paymentId: string }>;
}) {
  const { paymentId } = await params;
  await requireUser(`/checkout/processing/${paymentId}`);
  return (
    <Container className="py-12">
      <PaymentConfirming paymentId={paymentId} />
    </Container>
  );
}
