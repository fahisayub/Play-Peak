import { requirePermission } from '@/features/auth/server-session';
import { ReviewsScreen } from '@/features/admin/reviews-screen';

export default async function AdminReviewsPage() {
  await requirePermission('reviews:moderate', '/admin/reviews');
  return <ReviewsScreen />;
}
