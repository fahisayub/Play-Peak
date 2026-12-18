import * as Sentry from '@sentry/node';
import type { ErrorReporter } from '../../error-reporter.port';

export interface SentryOptions {
  dsn: string;
  environment: string;
  /** Tests hand in a transport that keeps what would be sent; production leaves it out. */
  transport?: Sentry.NodeOptions['transport'];
}

/**
 * Errors only: no tracing, no replay, no breadcrumbs, and nothing about the request or the person is sent
 * (docs/OPERATIONS.md section 6). The default integrations are off, so nothing is read from requests; the only
 * things sent are the error, its stack and the plain labels in `context` (a request id).
 */
export function createSentryReporter({
  dsn,
  environment,
  transport,
}: SentryOptions): ErrorReporter & {
  flush(): Promise<boolean>;
} {
  Sentry.init({
    dsn,
    environment,
    defaultIntegrations: false,
    tracesSampleRate: 0,
    maxBreadcrumbs: 0,
    ...(transport ? { transport } : {}),
    beforeSend(event) {
      delete event.request;
      delete event.user;
      delete event.server_name;
      return event;
    },
  });
  return {
    report(error, context = {}) {
      Sentry.withScope((scope) => {
        for (const [key, value] of Object.entries(context)) {
          if (value !== undefined) scope.setTag(key, String(value));
        }
        Sentry.captureException(error instanceof Error ? error : new Error(String(error)));
      });
    },
    flush: () => Sentry.flush(2000),
  };
}
