import { PASSWORD_MAX, PASSWORD_MIN, SESSION_DAYS } from '@playpeak/shared';
import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { admin } from 'better-auth/plugins';
import type { Connection } from 'mongoose';

const ONE_DAY_SECONDS = 24 * 60 * 60;

export interface BetterAuthSettings {
  secret: string;
  /** The web address. Cookies are set for it, because the browser reaches the API through it. */
  baseUrl: string;
  production: boolean;
}

/**
 * Better Auth on our one Mongo connection, so there is a single pool and sign-up can share a
 * transaction with our own writes. Spike result, 2026-12-15: ids are ObjectIds, collections are
 * `user`, `session`, `account` and `verification`, a ban sets `banned`, `banReason`, `banExpires`.
 */
export function createBetterAuth(connection: Connection, settings: BetterAuthSettings) {
  return betterAuth({
    baseURL: settings.baseUrl,
    secret: settings.secret,
    trustedOrigins: [settings.baseUrl],
    database: mongodbAdapter(connection.db as never, { client: connection.getClient() as never }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      autoSignIn: true,
    },
    session: {
      expiresIn: SESSION_DAYS * ONE_DAY_SECONDS,
      updateAge: ONE_DAY_SECONDS,
      // A cached session would keep a disabled customer signed in (docs/DATA-MODEL.md §1).
      cookieCache: { enabled: false },
    },
    user: { additionalFields: { closedAt: { type: 'date', required: false, input: false } } },
    plugins: [admin({ defaultRole: 'shopper', adminRoles: ['admin'] })],
    // Limits are applied once, in Express (docs/API.md §1), so they are counted in one place.
    rateLimit: { enabled: false },
    advanced: {
      cookiePrefix: 'playpeak',
      useSecureCookies: settings.production,
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', secure: settings.production },
    },
  });
}

export type BetterAuthInstance = ReturnType<typeof createBetterAuth>;
