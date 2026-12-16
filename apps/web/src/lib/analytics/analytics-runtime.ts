import type { Analytics, AnalyticsEvent } from './analytics.port';
import { isAdminPath, mayRecord } from './clean-path';

/**
 * The tools that are running right now: empty until the visitor accepts, and empty again when they decline.
 * Feature code calls `track`; it does nothing when no tool is running, so it is always safe to call.
 */
let running: Analytics[] = [];

export const startAnalytics = (tools: Analytics[]): void => {
  running = tools;
  for (const tool of tools) tool.load();
};

export const stopAnalytics = (): void => {
  for (const tool of running) tool.forget();
  running = [];
};

export const hasAnalytics = (): boolean => running.length > 0;

/** Each tool is told about a page unless it is an admin page; recording tools are switched on only where it is allowed. */
export function pageViewed(path: string, cleaned: string): void {
  const admin = isAdminPath(path);
  for (const tool of running) {
    tool.recording?.(!admin && mayRecord(path));
    if (!admin) tool.pageView(cleaned);
  }
}

export function track(event: AnalyticsEvent): void {
  if (typeof window === 'undefined' || isAdminPath(window.location.pathname)) return;
  for (const tool of running) tool.track(event);
}
