import { requirePermission } from '@/features/auth/server-session';
import { ProductsScreen } from '@/features/admin/products-screen';

export default async function AdminProductsPage() {
  await requirePermission('catalogue:manage', '/admin/products');
  return <ProductsScreen />;
}
