/** What may travel with a report: the request id and plain labels. Never names, emails or addresses. */
export type ReportContext = Record<string, string | number | boolean | undefined>;

export interface ErrorReporter {
  report(error: unknown, context?: ReportContext): void;
}
