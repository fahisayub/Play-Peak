import { DEFAULT_TIME_ZONE } from '@playpeak/shared';
import { z } from 'zod';

const MIN_SECRET_LENGTH = 32;
const DEFAULT_PORT = 4000;

/** An empty line in `.env` means "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const csv = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.string()).min(1, 'List at least one provider, for example: fake'));

/** Every setting the API reads. `.env.example` must list exactly these names (see settings.test.ts). */
export const apiSettingsSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(DEFAULT_PORT),
  TIME_ZONE: z.string().min(1).default(DEFAULT_TIME_ZONE),
  INTERNAL_API_KEY: z.string().min(16, 'Use at least 16 characters'),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'Use a MongoDB connection string'),
  BETTER_AUTH_SECRET: z
    .string()
    .min(MIN_SECRET_LENGTH, `Use at least ${MIN_SECRET_LENGTH} characters`),
  BETTER_AUTH_URL: z.url(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  /** Sign-in and sign-up tries per visitor per minute. Leave at 5; only the end-to-end tests raise it. */
  AUTH_ATTEMPTS_PER_MINUTE: z.coerce.number().int().min(1).max(1000).default(5),
  ENABLED_PAYMENT_PROVIDERS: csv,
  /** Who turns a device location into a city and PIN code. `fake` invents answers and is refused in production. */
  GEOCODING_PROVIDER: z.enum(['nominatim', 'fake']).default('nominatim'),
  /**
   * Who writes the review summary, in the order they are tried: if the first cannot, the next does.
   * `fake` invents answers and is refused in production.
   */
  AI_PROVIDERS: z
    .string()
    .default('gemini')
    .transform((value) =>
      value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.enum(['gemini', 'fake'])).min(1, 'List at least one: gemini or fake')),
  /** Empty switches Gemini off. Read only by the Gemini adapter. */
  GEMINI_API_KEY: optional(z.string()),
  /** Google retires models, so the name lives here and nowhere in code. */
  GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  /** Tried when `GEMINI_MODEL` cannot answer. Empty means no second Gemini model. */
  GEMINI_FALLBACK_MODEL: optional(z.string().min(1)),
  S3_ENDPOINT: optional(z.url()),
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: optional(z.string()),
  S3_ACCESS_KEY_ID: optional(z.string()),
  S3_SECRET_ACCESS_KEY: optional(z.string()),
  S3_PUBLIC_URL: optional(z.url()),
  SENTRY_DSN: optional(z.url()),
});

/** Used only by the seed script. */
export const seedSettingsSchema = z.object({
  SEED_ADMIN_EMAIL: z.email(),
  SEED_ADMIN_PASSWORD: z.string().min(12, 'Use at least 12 characters'),
});

export type ApiSettings = z.infer<typeof apiSettingsSchema>;
