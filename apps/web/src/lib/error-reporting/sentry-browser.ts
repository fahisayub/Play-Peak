import * as Sentry from '@sentry/browser';

/**
 * Errors only: no replay, no tracing and no breadcrumbs, and nothing about the page address, the request or the
 * person leaves the browser. Uncaught errors and unhandled rejections are collected by the two handlers below.
 */
export function createBrowserReporter(dsn: string): (error: unknown) => void {
  Sentry.init({
    dsn,
    defaultIntegrations: false,
    integrations: [Sentry.globalHandlersIntegration()],
    tracesSampleRate: 0,
    maxBreadcrumbs: 0,
    beforeSend(event) {
      delete event.request;
      delete event.user;
      return event;
    },
  });
  return (error) => {
    Sentry.captureException(error instanceof Error ? error : new Error(String(error)));
  };
}
