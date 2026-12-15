import { describe, expect, it } from 'vitest';
import { describeAuthFailure } from './auth-errors';
import { logInAddress, safeNextPath } from './safe-next';

describe('safeNextPath', () => {
  it('keeps an address on this site', () => {
    expect(safeNextPath('/products?age=5')).toBe('/products?age=5');
    expect(safeNextPath('/products/ticket-to-ride')).toBe('/products/ticket-to-ride');
  });

  it('sends anything else home', () => {
    for (const bad of [
      '//evil.example',
      'https://evil.example',
      '/\\evil.example',
      'javascript:alert(1)',
      '',
      null,
      undefined,
      '/a\nb',
    ]) {
      expect(safeNextPath(bad as string)).toBe('/');
    }
    expect(safeNextPath('//evil.example', '/orders')).toBe('/orders');
  });

  it('builds a log in address that carries the way back', () => {
    expect(logInAddress('/cart?x=1')).toBe('/log-in?next=%2Fcart%3Fx%3D1');
  });
});

describe('describeAuthFailure', () => {
  it('uses the product wording for the library codes', () => {
    expect(
      describeAuthFailure(401, {
        code: 'INVALID_EMAIL_OR_PASSWORD',
        message: 'Invalid email or password',
      }).message,
    ).toBe("That email or password isn't right.");
    expect(
      describeAuthFailure(403, { code: 'BANNED_USER', message: 'You have been banned' }).message,
    ).toBe('This account is disabled.');
    expect(
      describeAuthFailure(422, { code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' }).message,
    ).toBe('An account with this email already exists.');
  });

  it('passes through the field messages from our own validation', () => {
    const failure = describeAuthFailure(400, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Check the highlighted fields.',
        fields: { email: 'Enter an email address like name@example.com.' },
      },
    });
    expect(failure.fields).toEqual({ email: 'Enter an email address like name@example.com.' });
  });

  it('says something plain for a rate limit and for anything unexpected, never the raw text', () => {
    expect(
      describeAuthFailure(429, { error: { code: 'RATE_LIMITED', message: 'x' } }).message,
    ).toMatch(/Too many tries/);
    expect(describeAuthFailure(500, { message: 'stack trace at line 4' }).message).toBe(
      'Something went wrong. Please try again.',
    );
    expect(describeAuthFailure(502, null).message).toBe('Something went wrong. Please try again.');
  });
});
