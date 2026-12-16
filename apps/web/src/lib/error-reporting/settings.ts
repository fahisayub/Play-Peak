/** Set at build time. Empty means no reporting, which is the case in development and tests. */
export const SENTRY_DSN: string = process.env.NEXT_PUBLIC_SENTRY_DSN ?? '';
