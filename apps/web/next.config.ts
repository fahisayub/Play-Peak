import { loadEnvConfig } from '@next/env';
import type { NextConfig } from 'next';
import { resolve } from 'node:path';

// In development all settings live in one `.env` at the repository root (Q44). Production uses the host's settings.
const root = resolve(import.meta.dirname, '../..');
loadEnvConfig(root, process.env.NODE_ENV !== 'production');

const apiUrl = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

// Product pictures are resized by Next.js for the screen (spec 006). It only fetches from the two places pictures
// can come from: the API's own folder when developing, and the storage address (`S3_PUBLIC_URL`) in production.
const pictureHosts = [apiUrl, process.env.S3_PUBLIC_URL].flatMap((address) => {
  try {
    return address ? [new URL(address)] : [];
  } catch {
    return [];
  }
});
const developing = process.env.NODE_ENV !== 'production';

const config: NextConfig = {
  transpilePackages: ['@playpeak/shared'],
  outputFileTracingRoot: root,
  poweredByHeader: false,
  // Next writes an AGENTS.md of upgrade notes into the app folder; it is not part of this project.
  experimental: { agentUpgrade: false },
  // The browser talks only to this address; `/api/*` is forwarded to the API, so cookies stay on one site.
  images: {
    remotePatterns: pictureHosts.map((url) => ({
      protocol: url.protocol === 'http:' ? ('http' as const) : ('https' as const),
      hostname: url.hostname,
      ...(url.port ? { port: url.port } : {}),
      pathname: '/**',
    })),
    // Next refuses to fetch from this machine's own address unless told; only while developing.
    dangerouslyAllowLocalIP: developing,
    // Each picture has its own random file name and never changes, so a resized copy can be kept for a year.
    minimumCacheTTL: 31_536_000,
  },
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
