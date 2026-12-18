/** Where the end-to-end run lives: its own ports and its own database, so it never touches development data. */
// Not 4190: browsers and Node refuse to fetch from that port (it is on the "bad ports" list).
export const WEB_PORT = 3195;
export const API_PORT = 4195;
export const WEB_URL = `http://localhost:${WEB_PORT}`;
export const API_URL = `http://localhost:${API_PORT}`;
// The stand-in for Razorpay's servers.
export const STUB_PORT = 4196;
export const STUB_URL = `http://127.0.0.1:${STUB_PORT}`;

/** Test-only Razorpay keys: they work only against the stand-in. */
export const RAZORPAY_KEYS = {
  keyId: 'rzp_test_e2e0000000',
  keySecret: 'e2e-razorpay-key-secret',
  webhookSecret: 'e2e-razorpay-webhook-secret',
};

const base = process.env.E2E_MONGODB_BASE ?? 'mongodb://127.0.0.1:27017';
export const MONGODB_URI = `${base}/playpeak_e2e?replicaSet=rs0&directConnection=true`;

export const ADMIN = { email: 'e2e-admin@example.com', password: 'E2e-admin-password-1' };

/** Test-only secrets. They protect nothing: the database is emptied at the start of every run. */
export const SERVER_ENV = {
  NODE_ENV: 'development',
  PORT: String(API_PORT),
  MONGODB_URI,
  INTERNAL_API_KEY: 'e2e-internal-key-0123456789',
  BETTER_AUTH_SECRET: 'e2e-secret-e2e-secret-e2e-secret-0123456789',
  BETTER_AUTH_URL: WEB_URL,
  // The test payment comes first, so it stays the default; Razorpay tests pick the other one.
  ENABLED_PAYMENT_PROVIDERS: 'fake,razorpay',
  RAZORPAY_KEY_ID: RAZORPAY_KEYS.keyId,
  RAZORPAY_KEY_SECRET: RAZORPAY_KEYS.keySecret,
  RAZORPAY_WEBHOOK_SECRET: RAZORPAY_KEYS.webhookSecret,
  RAZORPAY_API_URL: STUB_URL,
  // The end-to-end run never reaches the real map service.
  GEOCODING_PROVIDERS: 'fake',
  // Invented "Customers say" summaries: the run never reaches Google.
  AI_PROVIDERS: 'fake',
  // Every test signs in from the same address, so the production limit of 5 a minute would stop the run.
  AUTH_ATTEMPTS_PER_MINUTE: '1000',
  SEED_ADMIN_EMAIL: ADMIN.email,
  SEED_ADMIN_PASSWORD: ADMIN.password,
  API_URL,
  SITE_URL: WEB_URL,
  SITE_INDEXABLE: 'false',
  TIME_ZONE: 'Asia/Kolkata',
  SENTRY_DSN: '',
  NEXT_PUBLIC_SENTRY_DSN: '',
  // The root `.env` may hold the live site's values (the real bucket, keys and Sentry). Empty means "not set", and a
  // value set here is never replaced from that file, so a test run can never write to or call anything live.
  S3_ENDPOINT: '',
  S3_BUCKET: '',
  S3_ACCESS_KEY_ID: '',
  S3_SECRET_ACCESS_KEY: '',
  S3_PUBLIC_URL: '',
  LOCATIONIQ_API_KEY: '',
  GEMINI_API_KEY: '',
  GEMINI_FALLBACK_MODEL: '',
  // Fake ids: the consent test blocks the real scripts and only checks when they are asked for.
  NEXT_PUBLIC_ANALYTICS_PROVIDERS: 'ga4,clarity',
  NEXT_PUBLIC_GA_MEASUREMENT_ID: 'G-E2ETEST01',
  NEXT_PUBLIC_CLARITY_PROJECT_ID: 'e2etest01',
};
