import { redirect } from 'next/navigation';
import { navFor } from '@/features/admin/admin-nav';
import { requireStaff } from '@/features/auth/server-session';

/** `/admin` goes to the first page this person may open, which is the orders for most (docs/SCREENS.md section 2). */
export default async function AdminHome(): Promise<never> {
  const user = await requireStaff('/admin');
  const orders = navFor(user.role).find((item) => item.href === '/admin/orders');
  redirect((orders ?? navFor(user.role)[0])?.href ?? '/');
}
