import { requirePermission } from '@/features/auth/server-session';
import { CustomersScreen } from '@/features/admin/customers-screen';

export default async function AdminCustomersPage() {
  await requirePermission('customers:view', '/admin/customers');
  return <CustomersScreen />;
}
