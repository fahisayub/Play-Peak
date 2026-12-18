import {
  adminReviewsQuery,
  idParams,
  moderateReviewBody,
  productIdParams,
  productSlugParams,
  putReviewBody,
  reviewsQuery,
} from '@playpeak/shared';
import { Router } from 'express';
import { requireSession } from '../../platform/auth/auth-middleware';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import { validate } from '../../platform/http/validate';
import { perMinute, rateLimiter } from '../../platform/rate-limit/rate-limit';
import type { ReviewAdminController, ReviewController } from './review.controller';
import { requirePermission } from '../../platform/auth/auth-middleware';

const REVIEWS_PER_MINUTE = 30;

/** The public list of a product's reviews, and the signed-in shopper's own (docs/API.md §7). */
export function reviewRoutes(
  controller: ReviewController,
  identity: IdentityProvider,
  internalKey: string,
): Router {
  const router = Router();
  router.get(
    '/products/:slug/reviews',
    validate({ params: productSlugParams, query: reviewsQuery }),
    controller.listPublished,
  );
  const own = [
    requireSession(identity),
    rateLimiter({ ...perMinute(REVIEWS_PER_MINUTE), internalKey, userId: (req) => req.user?.id }),
    validate({ params: productIdParams }),
  ];
  router.get('/reviews/mine/:productId', ...own, controller.mine);
  router.put(
    '/reviews/mine/:productId',
    ...own,
    validate({ body: putReviewBody }),
    controller.save,
  );
  router.delete('/reviews/mine/:productId', ...own, controller.remove);
  return router;
}

/** Relative to `/admin`; the admin router has already checked the role. */
export function reviewAdminRoutes(controller: ReviewAdminController): Router {
  const router = Router();
  router.get(
    '/reviews',
    requirePermission('reviews:moderate'),
    validate({ query: adminReviewsQuery }),
    controller.list,
  );
  router.patch(
    '/reviews/:id',
    requirePermission('reviews:moderate'),
    validate({ params: idParams, body: moderateReviewBody }),
    controller.moderate,
  );
  return router;
}
