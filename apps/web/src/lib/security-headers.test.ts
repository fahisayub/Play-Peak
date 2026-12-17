import { describe, expect, it } from 'vitest';
import config from '../../next.config';

describe('security headers', () => {
  it('lets only our own pages ask for the device location', async () => {
    const rules = (await config.headers?.()) ?? [];
    const everyPage = rules.find((rule) => rule.source === '/:path*');
    const policy = everyPage?.headers.find((header) => header.key === 'Permissions-Policy');
    expect(policy?.value).toBe('geolocation=(self)');
  });
});
