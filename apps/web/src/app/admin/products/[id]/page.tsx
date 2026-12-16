import { ProductFormScreen } from '@/features/admin/product-form-screen';
import { requirePermission } from '@/features/auth/server-session';

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requirePermission('catalogue:manage', `/admin/products/${id}`);
  return <ProductFormScreen id={id} />;
}
