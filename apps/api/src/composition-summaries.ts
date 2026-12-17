import type { Router } from 'express';
import type { ApiSettings } from './config/settings';
import type { ProductRepository } from './modules/products';
import {
  createMongoSummaryRepository,
  createSummaryAdminController,
  createSummaryController,
  createSummaryService,
  createTimerScheduler,
  summaryAdminRoutes,
  summaryRoutes,
  type ReviewRepository,
  type SummaryService,
} from './modules/reviews';
import { chooseSummarizer } from './platform/ai/summarizer.choice';
import type { MongoDatabase } from './platform/database';
import type { ErrorReporter } from './platform/error-reporting/error-reporter.port';
import type { Logger } from './platform/logging/logger.port';

export interface SummariesDeps {
  settings: ApiSettings;
  database: MongoDatabase;
  reviews: ReviewRepository;
  products: ProductRepository;
  logger: Logger;
  reporter: ErrorReporter;
}

/** The "Customers say" summary (spec 005): the writers named in `AI_PROVIDERS`, tried in order, and its routes. */
export function composeSummaries(deps: SummariesDeps): {
  service: SummaryService;
  publicRoutes: Router;
  adminRoutes: Router;
} {
  const { settings, database, reviews, products, logger, reporter } = deps;
  const service = createSummaryService({
    summaries: createMongoSummaryRepository(database.connection),
    reviews,
    products,
    summarizer: chooseSummarizer(settings, {
      onFallback: (failure, next) =>
        logger.warn('A summary writer failed; trying the next', { code: failure.kind, next }),
    }),
    scheduler: createTimerScheduler((error) => {
      logger.error('A summary rebuild broke', { area: 'review-summary' });
      reporter.report(error, { area: 'review-summary' });
    }),
    now: () => new Date(),
    logger,
    report: (error, context) => reporter.report(error, context),
  });
  return {
    service,
    publicRoutes: summaryRoutes(createSummaryController(service)),
    adminRoutes: summaryAdminRoutes(createSummaryAdminController(service)),
  };
}
