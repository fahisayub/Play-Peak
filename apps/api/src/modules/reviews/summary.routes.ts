import { productIdParams, productSlugParams, setSummaryHiddenBody } from '@playpeak/shared';
import { Router } from 'express';
import { requirePermission } from '../../platform/auth/auth-middleware';
import { validate } from '../../platform/http/validate';
import type { SummaryAdminController, SummaryController } from './summary.controller';

/** The stored summary for a product page; it never calls the writer (SUM-3). */
export function summaryRoutes(controller: SummaryController): Router {
  const router = Router();
  router.get(
    '/products/:slug/review-summary',
    validate({ params: productSlugParams }),
    controller.show,
  );
  return router;
}

/** Relative to `/admin`; the admin router has already checked the role. */
export function summaryAdminRoutes(controller: SummaryAdminController): Router {
  const router = Router();
  const allowed = requirePermission('reviews:moderate');
  router.get('/review-summaries', allowed, controller.list);
  router.patch(
    '/review-summaries/:productId',
    allowed,
    validate({ params: productIdParams, body: setSummaryHiddenBody }),
    controller.setHidden,
  );
  router.post(
    '/review-summaries/:productId/regenerate',
    allowed,
    validate({ params: productIdParams }),
    controller.regenerate,
  );
  return router;
}
