import type { Analytics, AnalyticsSettings } from './analytics.port';
import { createClarity } from './providers/clarity/clarity';
import { createGa4 } from './providers/ga4/ga4';

/** Which tools exist. To add one, write its adapter and add one line here; to remove one, delete both (docs/OPERATIONS.md section 7). */
const FACTORIES: Record<string, (settings: AnalyticsSettings) => Analytics | null> = {
  ga4: (s) => (s.ga4MeasurementId ? createGa4(s.ga4MeasurementId) : null),
  clarity: (s) => (s.clarityProjectId ? createClarity(s.clarityProjectId) : null),
};

/** The tools named in `NEXT_PUBLIC_ANALYTICS_PROVIDERS` (such as `ga4,clarity`) that also have their id set. */
export function enabledAnalytics(list: string, settings: AnalyticsSettings): Analytics[] {
  return list
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .flatMap((name) => FACTORIES[name]?.(settings) ?? []);
}
