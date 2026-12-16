import { requirePermission } from '@/features/auth/server-session';
import { ProductFormScreen } from '@/features/admin/product-form-screen';

export default async function NewProductPage() {
  await requirePermission('catalogue:manage', '/admin/products/new');
  return <ProductFormScreen />;
}
