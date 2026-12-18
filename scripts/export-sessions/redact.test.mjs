// Tests for the redaction rules (DECISIONS 180). The fake secrets are built from pieces so the repository's own secret
// scanners do not mistake this file for a leak. Run with `bun test scripts`.
import { describe, expect, test } from 'bun:test';
import { findLeaks, redact } from './redact.mjs';

const clean = (text) => redact(text).text;
const join = (...parts) => parts.join('');

describe('what is removed', () => {
  test('a connection string with a login, and the cluster name', () => {
    const text = `uri ${join('mongodb', '+srv://', 'owner:', 'hunter2hunter2', '@cluster0.ab12cd.', 'mongodb.net/playpeak')} done`;
    const result = clean(text);
    expect(result).not.toContain('hunter2');
    expect(result).not.toContain('cluster0');
    expect(result).toContain('mongodb+srv://[redacted]@');
  });

  test('an error-reporting address that has the key before the @', () => {
    const result = clean(
      join('https://', 'a'.repeat(8), '1b2c3d4e5f60718293a4b5c6d7e8@o123.ingest.sentry.io/456'),
    );
    expect(result).toBe('https://[redacted]@o123.ingest.sentry.io/456');
  });

  test('payment, cloud, Google, GitHub and location-service keys', () => {
    const keys = [
      join('rzp_', 'test_', 'AbCdEf123456'),
      join('AKIA', 'ABCDEFGHIJKLMNOP'),
      join('AIza', 'SyA-1234567890abcdefghijk_lmn'),
      join('ghp_', 'a'.repeat(30)),
      join('pk.', 'abcdef0123456789abcdef01'),
    ];
    for (const key of keys) expect(clean(`the key is ${key} ok`)).not.toContain(key);
    expect(clean(join('rzp_', 'live_', 'Zz99Yy88Xx77'))).toBe('rzp_live_[redacted]');
  });

  test('settings named like a secret keep their name and lose their value', () => {
    expect(clean(join('BETTER_AUTH_', 'SECRET=', 'q1w2e3r4t5y6u7i8o9p0'))).toBe(
      'BETTER_AUTH_SECRET=[redacted]',
    );
    expect(clean(`INTERNAL_API_KEY: '${join('s3cr3t', '-value-1')}'`)).toBe(
      "INTERNAL_API_KEY: '[redacted]'",
    );
    expect(clean('{"password": "correct-horse-battery"}')).toBe('{"password": "[redacted]"}');
    expect(clean('SEED_ADMIN_PASSWORD=<your password>')).toBe(
      'SEED_ADMIN_PASSWORD=<your password>',
    );
  });

  test('a setting that is not secret is left alone', () => {
    const text = 'ENABLED_PAYMENT_PROVIDERS=razorpay and ALLOW_LIVE_PAYMENTS=false';
    expect(clean(text)).toBe(text);
  });
});

describe('what is removed, continued', () => {
  test('passwords said in words, bearer tokens, cookies and tokens in cookies', () => {
    expect(clean('the password is Tr0ub4dor&3xyz now')).toContain('[redacted]');
    expect(clean(`Authorization: Bearer ${'a1B2'.repeat(8)}`)).toContain('Bearer [redacted]');
    expect(clean('Cookie: a=1; better-auth.session_token=abc.def')).toBe('Cookie: [redacted]');
  });

  test('personal email addresses, but not the placeholders the project uses', () => {
    expect(clean(`write to ${join('someone', '@', 'gmail.com')}`)).toBe('write to [email]');
    expect(clean('shopper@example.com and 12345+me@users.noreply.github.com')).toBe(
      'shopper@example.com and 12345+me@users.noreply.github.com',
    );
    expect(clean('Co-Authored-By: Claude <noreply@anthropic.com>')).toContain(
      'noreply@anthropic.com',
    );
  });

  test('the local user name and path, addresses, phone numbers and a long random token', () => {
    expect(clean('/Users/muhammedfahiz/My Projects/playpeak')).toBe('~/My Projects/playpeak');
    expect(clean('server 203.0.113.7 and 127.0.0.1')).toBe('server [ip] and 127.0.0.1');
    expect(clean('call 9876543210 or +91 98765 43210')).toBe('call [phone] or +91 98765 43210');
    expect(clean('id 5f3a9c0de1b24a7f8c6d0e1a2b3c4d5e')).toBe('id [hex-id]');
    expect(clean(`token ${join('Zx9Kq2', 'Lm4Vb7Nc1Pd8', 'Rt5Yw3Hs6Jg0Fa2Eu9Ti')}`)).toBe(
      'token [token]',
    );
  });

  test('ordinary long text is not mistaken for a key', () => {
    const text =
      'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678 apps/api/src/modules/carts/cart.pricing.ts createBetterAuthIdentityProvider';
    expect(clean(text)).toBe(text);
  });
});

describe('counting and checking', () => {
  test('counts how often each rule fired, never what it found', () => {
    const counts = {};
    redact(
      `${join('rzp_', 'test_', 'AbCdEf123456')} and ${join('rzp_', 'test_', 'ZyXwVu987654')}`,
      counts,
    );
    expect(counts).toEqual({ 'razorpay-key': 2 });
  });

  test('cleaned text passes the check, and text that was missed does not', () => {
    const dirty = `a line\nkey ${join('AKIA', 'ABCDEFGHIJKLMNOP')}\nmail ${join('me', '@', 'gmail.com')}`;
    expect(findLeaks(clean(dirty))).toEqual([]);
    expect(findLeaks(dirty).map((leak) => leak.line)).toContain(2);
    expect(findLeaks(dirty).map((leak) => leak.line)).toContain(3);
  });

  test('the check reports where and which rule, never the text', () => {
    const found = findLeaks(`x\n${join('ghp_', 'b'.repeat(30))}`);
    expect(JSON.stringify(found)).not.toContain('bbbb');
    expect(found[0]).toEqual({ line: 2, rule: 'service-key' });
  });
});
