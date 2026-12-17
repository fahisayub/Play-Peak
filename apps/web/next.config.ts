import { loadEnvConfig } from '@next/env';
import type { NextConfig } from 'next';
import { resolve } from 'node:path';

// In development all settings live in one `.env` at the repository root (Q44). Production uses the host's settings.
const root = resolve(import.meta.dirname, '../..');
loadEnvConfig(root, process.env.NODE_ENV !== 'production');

const apiUrl = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

const config: NextConfig = {
  transpilePackages: ['@playpeak/shared'],
  outputFileTracingRoot: root,
  poweredByHeader: false,
  // Next writes an AGENTS.md of upgrade notes into the app folder; it is not part of this project.
  experimental: { agentUpgrade: false },
  // The browser talks only to this address; `/api/*` is forwarded to the API, so cookies stay on one site.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          // Only our own pages may ask for the device location (spec 002); a page we embed or are embedded in may not.
          { key: 'Permissions-Policy', value: 'geolocation=(self)' },
        ],
      },
    ];
  },
};

export default config;
