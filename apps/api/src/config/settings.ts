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

type PaymentSettings = {
  NODE_ENV: string;
  ENABLED_PAYMENT_PROVIDERS: string[];
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  ALLOW_LIVE_PAYMENTS: boolean;
};

const RAZORPAY_NAMES = [
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
] as const;

type Problem = (path: string, message: string) => void;

function checkKeys(settings: PaymentSettings, problem: Problem): void {
  for (const name of RAZORPAY_NAMES) {
    if (!settings[name]) problem(name, 'Needed when razorpay is in ENABLED_PAYMENT_PROVIDERS');
  }
  const key = settings.RAZORPAY_KEY_ID;
  if (key && !/^rzp_(test|live)_/.test(key)) {
    problem('RAZORPAY_KEY_ID', 'Use a key that starts rzp_test_ or rzp_live_');
  }
  if (key?.startsWith('rzp_live_') && !settings.ALLOW_LIVE_PAYMENTS) {
    problem(
      'ALLOW_LIVE_PAYMENTS',
      'A live key moves real money. Set this to true only when you mean it',
    );
  }
}

/**
 * The rules that depend on more than one setting: no free goods in production, what Razorpay needs, and no real
 * money by accident. The test payment (`fake`) takes no money, so the live shop never runs it, alone or beside Razorpay.
 */
function checkPaymentSettings(settings: PaymentSettings, context: z.RefinementCtx): void {
  const problem: Problem = (path, message) =>
    context.addIssue({ code: 'custom', path: [path], message });
  if (settings.NODE_ENV === 'production' && settings.ENABLED_PAYMENT_PROVIDERS.includes('fake')) {
    problem(
      'ENABLED_PAYMENT_PROVIDERS',
      'Remove fake: it takes no money, so it may not run in production. Set it to razorpay',
    );
  }
  if (settings.ENABLED_PAYMENT_PROVIDERS.includes('razorpay')) checkKeys(settings, problem);
}

/** A keyed map service needs its key; otherwise every lookup would fail at the first press. */
function checkGeocodingSettings(
  settings: { GEOCODING_PROVIDERS: string[]; LOCATIONIQ_API_KEY?: string | undefined },
  context: z.RefinementCtx,
): void {
  if (settings.GEOCODING_PROVIDERS.includes('locationiq') && !settings.LOCATIONIQ_API_KEY) {
    context.addIssue({
      code: 'custom',
      path: ['LOCATIONIQ_API_KEY'],
      message: 'Needed when locationiq is in GEOCODING_PROVIDERS',
    });
  }
}

/** Every setting the API reads. `.env.example` must list exactly these names (see settings.test.ts). */
export const apiSettingsSchema = z
  .object({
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
    /** Razorpay's key id (public: the browser needs it) and its two secrets. All three are needed when `razorpay` is enabled. */
    RAZORPAY_KEY_ID: optional(z.string()),
    RAZORPAY_KEY_SECRET: optional(z.string()),
    /** A string you choose when you add the webhook in Razorpay's dashboard. Not the same as the key secret. */
    RAZORPAY_WEBHOOK_SECRET: optional(z.string()),
    /** Only the tests set this, to point at a local stand-in for Razorpay. */
    RAZORPAY_API_URL: optional(z.url()),
    /** Live keys (`rzp_live_`) are refused unless this is `true`: no real money until you say so. */
    ALLOW_LIVE_PAYMENTS: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    /**
     * Who turns a device location into a city and PIN code, in the order they are tried: if the first cannot,
     * the next does. `fake` invents answers and is refused in production.
     */
    GEOCODING_PROVIDERS: z
      .string()
      .default('nominatim')
      .transform((value) =>
        value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      )
      .pipe(
        z
          .array(z.enum(['locationiq', 'nominatim', 'fake']))
          .min(1, 'List at least one: locationiq, nominatim or fake'),
      ),
    /** The LocationIQ account's access token. A secret. Needed when locationiq is in GEOCODING_PROVIDERS. */
    LOCATIONIQ_API_KEY: optional(z.string()),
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
  })
  .superRefine((settings, context) => {
    checkPaymentSettings(settings, context);
    checkGeocodingSettings(settings, context);
  });

/** Used only by the seed script. */
export const seedSettingsSchema = z.object({
  SEED_ADMIN_EMAIL: z.email(),
  SEED_ADMIN_PASSWORD: z.string().min(12, 'Use at least 12 characters'),
});

export type ApiSettings = z.infer<typeof apiSettingsSchema>;
