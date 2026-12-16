import { redirect } from 'next/navigation';

/** `/admin` goes to the orders, the first thing an admin checks (SCREENS.md section 2). */
export default function AdminHome(): never {
  redirect('/admin/orders');
}
