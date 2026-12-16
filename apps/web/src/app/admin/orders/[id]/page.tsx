import { OrderDetailScreen } from '@/features/admin/order-detail-screen';

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  return <OrderDetailScreen id={(await params).id} />;
}
