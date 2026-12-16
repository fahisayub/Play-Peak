import { ProductFormScreen } from '@/features/admin/product-form-screen';

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  return <ProductFormScreen id={(await params).id} />;
}
