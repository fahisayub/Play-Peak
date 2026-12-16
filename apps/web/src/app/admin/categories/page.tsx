import { requirePermission } from '@/features/auth/server-session';
import { CategoriesScreen } from '@/features/admin/categories-screen';

export default async function AdminCategoriesPage() {
  await requirePermission('catalogue:manage', '/admin/categories');
  return <CategoriesScreen />;
}
