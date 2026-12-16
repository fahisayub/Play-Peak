import { OrderDetailScreen } from '@/features/admin/order-detail-screen';
import { requirePermission } from '@/features/auth/server-session';

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePermission('orders:manage', `/admin/orders/${id}`);
  return <OrderDetailScreen id={id} />;
}
