import { requirePermission } from '@/features/auth/server-session';
import { OrdersScreen } from '@/features/admin/orders-screen';

export default async function AdminOrdersPage() {
  await requirePermission('orders:manage', '/admin/orders');
  return <OrdersScreen />;
}
