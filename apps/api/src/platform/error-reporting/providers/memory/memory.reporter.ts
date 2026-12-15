import type { ErrorReporter, ReportContext } from '../../error-reporter.port';

export interface MemoryReporter extends ErrorReporter {
  reports: { error: unknown; context: ReportContext }[];
}

/** Used in tests, and in development when no Sentry address is set. */
export function createMemoryReporter(): MemoryReporter {
  const reports: MemoryReporter['reports'] = [];
  return {
    reports,
    report(error, context = {}) {
      reports.push({ error, context });
    },
  };
}
