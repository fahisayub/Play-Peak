import { requirePermission } from '@/features/auth/server-session';
import { PaymentsScreen } from '@/features/admin/payments-screen';

export default async function AdminPaymentsPage() {
  await requirePermission('payments:view', '/admin/payments');
  return <PaymentsScreen />;
}
