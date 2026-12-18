import { PaymentDetailScreen } from '@/features/admin/payment-detail-screen';
import { requirePermission } from '@/features/auth/server-session';

export default async function AdminPaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePermission('payments:view', `/admin/payments/${id}`);
  return <PaymentDetailScreen id={id} />;
}
