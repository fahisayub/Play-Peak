import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseSettings, SettingsError } from './load-settings';
import { apiSettingsSchema, seedSettingsSchema } from './settings';

const ROOT = resolve(import.meta.dirname, '../../../..');

/** Web settings are listed here until apps/web has its own schema (Build plan 2.8). */
const WEB_NAMES = [
  'API_URL',
  'SITE_URL',
  'SITE_INDEXABLE',
  'NEXT_PUBLIC_SENTRY_DSN',
  'NEXT_PUBLIC_ANALYTICS_PROVIDERS',
  'NEXT_PUBLIC_GA_MEASUREMENT_ID',
  'NEXT_PUBLIC_CLARITY_PROJECT_ID',
];

function namesInEnvExample(): string[] {
  const text = readFileSync(resolve(ROOT, '.env.example'), 'utf8');
  return [...text.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1] as string);
}

describe('settings and .env.example', () => {
  const declared = [
    ...Object.keys(apiSettingsSchema.shape),
    ...Object.keys(seedSettingsSchema.shape),
    ...WEB_NAMES,
  ].sort();

  it('lists every setting name in .env.example', () => {
    const missing = declared.filter((name) => !namesInEnvExample().includes(name));
    expect(missing, `Add these to .env.example: ${missing.join(', ')}`).toEqual([]);
  });

  it('declares every name found in .env.example', () => {
    const unknown = namesInEnvExample().filter((name) => !declared.includes(name));
    expect(unknown, `These names in .env.example have no setting: ${unknown.join(', ')}`).toEqual(
      [],
    );
  });
});

describe('parseSettings', () => {
  it('stops with the name of every missing or wrong setting', () => {
    expect.assertions(4);
    try {
      parseSettings(apiSettingsSchema, {
        BETTER_AUTH_SECRET: 'short',
        ENABLED_PAYMENT_PROVIDERS: '',
      });
    } catch (error) {
      expect(error).toBeInstanceOf(SettingsError);
      const message = (error as SettingsError).message;
      expect(message).toContain('MONGODB_URI');
      expect(message).toContain('BETTER_AUTH_SECRET');
      expect(message).toContain('INTERNAL_API_KEY');
    }
  });

  it('turns empty optional lines into "not set" and splits the provider list', () => {
    const settings = parseSettings(apiSettingsSchema, {
      INTERNAL_API_KEY: 'x'.repeat(16),
      MONGODB_URI: 'mongodb://localhost:27017/playpeak',
      BETTER_AUTH_SECRET: 'y'.repeat(32),
      BETTER_AUTH_URL: 'http://localhost:3000',
      ENABLED_PAYMENT_PROVIDERS: 'fake, razorpay',
      RAZORPAY_KEY_ID: 'rzp_test_abc',
      RAZORPAY_KEY_SECRET: 'secret',
      RAZORPAY_WEBHOOK_SECRET: 'hook',
      S3_ENDPOINT: '',
      SENTRY_DSN: '',
    });
    expect(settings.S3_ENDPOINT).toBeUndefined();
    expect(settings.SENTRY_DSN).toBeUndefined();
    expect(settings.ENABLED_PAYMENT_PROVIDERS).toEqual(['fake', 'razorpay']);
    expect(settings.PORT).toBe(4000);
    expect(settings.TRUST_PROXY_HOPS).toBe(1);
  });
});

describe('payment settings', () => {
  const base = {
    INTERNAL_API_KEY: 'x'.repeat(16),
    MONGODB_URI: 'mongodb://localhost:27017/playpeak',
    BETTER_AUTH_SECRET: 'y'.repeat(32),
    BETTER_AUTH_URL: 'http://localhost:3000',
  };
  const razorpay = {
    ...base,
    ENABLED_PAYMENT_PROVIDERS: 'razorpay',
    RAZORPAY_KEY_ID: 'rzp_test_abc',
    RAZORPAY_KEY_SECRET: 'secret',
    RAZORPAY_WEBHOOK_SECRET: 'hook',
  };
  const problems = (env: Record<string, string>) => {
    try {
      parseSettings(apiSettingsSchema, env);
      return [];
    } catch (error) {
      return (error as SettingsError).problems;
    }
  };

  it('accepts test keys, and needs nothing when Razorpay is off', () => {
    expect(problems(razorpay)).toEqual([]);
    expect(problems({ ...base, ENABLED_PAYMENT_PROVIDERS: 'fake' })).toEqual([]);
  });

  it('names each Razorpay value that is missing', () => {
    const list = problems({ ...base, ENABLED_PAYMENT_PROVIDERS: 'razorpay' });
    for (const name of ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET']) {
      expect(list.join('\n')).toContain(name);
    }
  });

  it('refuses a key that is neither test nor live', () => {
    expect(problems({ ...razorpay, RAZORPAY_KEY_ID: 'abc123' }).join()).toContain('rzp_test_');
  });

  it('refuses live keys until real money is allowed on purpose', () => {
    const live = { ...razorpay, RAZORPAY_KEY_ID: 'rzp_live_abc' };
    expect(problems(live).join()).toContain('ALLOW_LIVE_PAYMENTS');
    expect(problems({ ...live, ALLOW_LIVE_PAYMENTS: 'true' })).toEqual([]);
  });

  it('refuses the test payment in production in every combination, and allows it elsewhere (PAY-10)', () => {
    const production = { NODE_ENV: 'production' };
    for (const list of ['fake', 'fake,razorpay', 'razorpay,fake', ' razorpay , fake ']) {
      const env = { ...razorpay, ENABLED_PAYMENT_PROVIDERS: list };
      expect(problems(env), `${list} outside production`).toEqual([]);
      const list2 = problems({ ...env, ...production }).join();
      expect(list2, `${list} in production`).toContain('ENABLED_PAYMENT_PROVIDERS');
      expect(list2).toContain('Remove fake');
    }
  });

  it('refuses a production setting that lists no payment provider at all', () => {
    expect(problems({ ...base, NODE_ENV: 'production' }).join()).toContain(
      'ENABLED_PAYMENT_PROVIDERS',
    );
    expect(
      problems({ ...base, NODE_ENV: 'production', ENABLED_PAYMENT_PROVIDERS: '' }).join(),
    ).toContain('ENABLED_PAYMENT_PROVIDERS');
  });

  it('starts in production with Razorpay alone', () => {
    expect(problems({ ...razorpay, NODE_ENV: 'production' })).toEqual([]);
  });
});

describe('map service settings (spec 009)', () => {
  const base = {
    INTERNAL_API_KEY: 'x'.repeat(16),
    MONGODB_URI: 'mongodb://localhost:27017/playpeak',
    BETTER_AUTH_SECRET: 'y'.repeat(32),
    BETTER_AUTH_URL: 'http://localhost:3000',
    ENABLED_PAYMENT_PROVIDERS: 'fake',
  };
  const parse = (extra: Record<string, string>) =>
    parseSettings(apiSettingsSchema, { ...base, ...extra });
  const problems = (extra: Record<string, string>) => {
    try {
      parse(extra);
      return [];
    } catch (error) {
      return (error as SettingsError).problems;
    }
  };

  it('uses the public service alone when nothing is set, so nothing changes until a key is added', () => {
    expect(parse({}).GEOCODING_PROVIDERS).toEqual(['nominatim']);
  });

  it('splits the list in order and reads the key', () => {
    const settings = parse({
      GEOCODING_PROVIDERS: 'locationiq, nominatim',
      LOCATIONIQ_API_KEY: 'pk.abc',
    });
    expect(settings.GEOCODING_PROVIDERS).toEqual(['locationiq', 'nominatim']);
    expect(settings.LOCATIONIQ_API_KEY).toBe('pk.abc');
  });

  it('names the key when locationiq is listed without one', () => {
    const list = problems({ GEOCODING_PROVIDERS: 'locationiq,nominatim' });
    expect(list.join('\n')).toContain('LOCATIONIQ_API_KEY');
    expect(
      problems({ GEOCODING_PROVIDERS: 'locationiq', LOCATIONIQ_API_KEY: '' }).join(),
    ).toContain('LOCATIONIQ_API_KEY');
  });

  it('does not need the key when locationiq is not listed, and refuses names it does not know', () => {
    expect(problems({ GEOCODING_PROVIDERS: 'nominatim' })).toEqual([]);
    expect(problems({ GEOCODING_PROVIDERS: 'nominatim,google' }).join()).toContain(
      'GEOCODING_PROVIDERS',
    );
    expect(problems({ GEOCODING_PROVIDERS: '' }).join()).toContain('GEOCODING_PROVIDERS');
  });
});
