import { randomUUID } from 'node:crypto';
import { parseSettings } from '../src/config/load-settings';
import { apiSettingsSchema, type ApiSettings } from '../src/config/settings';

/** Settings for a test: its own database in the shared in-memory replica set. */
export function testSettings(overrides: Record<string, string> = {}): ApiSettings {
  const base = process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/?replicaSet=rs0';
  const uri = base.replace(/\/\?/, `/test_${randomUUID().slice(0, 8)}?`);
  return parseSettings(apiSettingsSchema, {
    NODE_ENV: 'test',
    INTERNAL_API_KEY: 'test-internal-key-123456',
    MONGODB_URI: uri,
    BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234',
    BETTER_AUTH_URL: 'http://localhost:3000',
    ENABLED_PAYMENT_PROVIDERS: 'fake',
    // Tests never reach the real map service.
    GEOCODING_PROVIDERS: 'fake',
    ...overrides,
  });
}

export const ALLOWED_ORIGIN = 'http://localhost:3000';
