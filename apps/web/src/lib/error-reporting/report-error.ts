import { SENTRY_DSN } from './settings';

type Report = (error: unknown) => void;

let reporting: Promise<Report> | null = null;

/** Loaded on the first error only, so the visitor who never hits one never downloads the library. */
function load(): Promise<Report> {
  reporting ??= import('./sentry-browser').then((adapter) =>
    adapter.createBrowserReporter(SENTRY_DSN),
  );
  return reporting;
}

/**
 * Sends an error from the browser to Sentry when `NEXT_PUBLIC_SENTRY_DSN` is set, and does nothing otherwise.
 * It never throws, because it runs inside error handling (docs/OPERATIONS.md section 6).
 */
export function reportError(error: unknown): void {
  if (!SENTRY_DSN) return;
  void load()
    .then((report) => report(error))
    .catch(() => undefined);
}
