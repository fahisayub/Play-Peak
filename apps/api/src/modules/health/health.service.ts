import type { Database } from '../../platform/database';

export interface HealthReport {
  status: 'ok' | 'degraded';
  database: 'ok' | 'error';
}

/** Says only whether the service and its database are up. No versions or internal detail. */
export async function checkHealth(database: Database): Promise<HealthReport> {
  const databaseUp = await database.isHealthy();
  return { status: databaseUp ? 'ok' : 'degraded', database: databaseUp ? 'ok' : 'error' };
}
