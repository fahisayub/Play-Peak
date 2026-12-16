import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ALLOWED_ORIGIN, testSettings } from '../../../test/test-settings';
import { createApp } from '../../app';
import {
  requirePermission,
  requireStaff,
  requireSession,
} from '../../platform/auth/auth-middleware';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import { createBetterAuthIdentity } from '../../platform/auth/providers/better-auth/better-auth.identity';
import { connectDatabase, type MongoDatabase } from '../../platform/database';
import { createMemoryReporter } from '../../platform/error-reporting/providers/memory/memory.reporter';
import { createMemoryLogger } from '../../platform/logging/providers/memory/memory.logger';
import { authRoutes } from './index';

const settings = testSettings();
let db: MongoDatabase;
let identity: IdentityProvider;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  db = await connectDatabase(settings.MONGODB_URI);
  identity = createBetterAuthIdentity(db.connection, {
    secret: settings.BETTER_AUTH_SECRET,
    baseUrl: settings.BETTER_AUTH_URL,
    production: false,
  }).provider;
  app = createApp({
    settings,
    logger: createMemoryLogger(),
    reporter: createMemoryReporter(),
    database: db,
    beforeJson: (server) =>
      server.use(
        '/api/auth',
        authRoutes({
          identity,
          webOrigin: ALLOWED_ORIGIN,
          internalKey: settings.INTERNAL_API_KEY,
          attemptsPerMinute: settings.AUTH_ATTEMPTS_PER_MINUTE,
        }),
      ),
    mount: (api) => {
      api.get(
        '/me',
        requireSession(identity),
        (req, res) => void res.json({ id: req.user?.id, role: req.user?.role }),
      );
      api.get(
        '/admin-only',
        requireStaff(identity),
        requirePermission('team:manage'),
        (_req, res) => void res.json({ ok: true }),
      );
    },
  });
});
afterAll(async () => {
  await db.connection.dropDatabase();
  await db.close();
});

const post = (path: string, body: object, ip: string, cookie?: string) => {
  const req = request(app).post(path).set('Origin', ALLOWED_ORIGIN).set('X-Forwarded-For', ip);
  return (cookie ? req.set('Cookie', cookie) : req).send(body);
};
const cookieOf = (res: request.Response) =>
  (res.headers['set-cookie'] as unknown as string[]).map((c) => c.split(';')[0]).join('; ');

describe('sign up', () => {
  it('makes a shopper even when the request asks for admin', async () => {
    const res = await post(
      '/api/auth/sign-up/email',
      { name: 'Sam', email: 'Sam@Example.com', password: 'longenough1', role: 'admin' },
      '10.0.0.1',
    );
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'sam@example.com', role: 'shopper' });
    const stored = await identity.getUser(res.body.user.id);
    expect(stored?.role).toBe('shopper');
  });

  it('signs the new person in with a secure session cookie', async () => {
    const res = await post(
      '/api/auth/sign-up/email',
      { name: 'Ann', email: 'ann@example.com', password: 'longenough1' },
      '10.0.0.2',
    );
    const cookie = (res.headers['set-cookie'] as unknown as string[]).join('\n');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    const me = await request(app).get('/api/v1/me').set('Cookie', cookieOf(res));
    expect(me.status).toBe(200);
    expect(me.body.role).toBe('shopper');
  });

  it('refuses a repeated email, in any letter case', async () => {
    await post(
      '/api/auth/sign-up/email',
      { name: 'Bo', email: 'bo@example.com', password: 'longenough1' },
      '10.0.0.3',
    );
    const again = await post(
      '/api/auth/sign-up/email',
      { name: 'Bo', email: 'BO@example.com', password: 'longenough1' },
      '10.0.0.3',
    );
    expect(again.status).toBeGreaterThanOrEqual(400);
    expect(again.status).toBeLessThan(500);
    expect(JSON.stringify(again.body)).toMatch(/exist|use/i);
  });

  it('answers a short password and a bad email with plain messages per field', async () => {
    const res = await post(
      '/api/auth/sign-up/email',
      { name: 'Cy', email: 'nope', password: 'short' },
      '10.0.0.4',
    );
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toEqual({
      email: 'Enter an email address like name@example.com.',
      password: 'Use 8 or more characters.',
    });
  });
});

describe('log in and log out', () => {
  it('gives the same error for a wrong password and an unknown email', async () => {
    await post(
      '/api/auth/sign-up/email',
      { name: 'Di', email: 'di@example.com', password: 'longenough1' },
      '10.0.1.1',
    );
    const wrong = await post(
      '/api/auth/sign-in/email',
      { email: 'di@example.com', password: 'wrongwrong1' },
      '10.0.1.2',
    );
    const unknown = await post(
      '/api/auth/sign-in/email',
      { email: 'nobody@example.com', password: 'wrongwrong1' },
      '10.0.1.2',
    );
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('logs in, then logs out and loses access', async () => {
    const login = await post(
      '/api/auth/sign-in/email',
      { email: 'di@example.com', password: 'longenough1' },
      '10.0.1.3',
    );
    expect(login.status).toBe(200);
    const cookie = cookieOf(login);
    expect((await request(app).get('/api/v1/me').set('Cookie', cookie)).status).toBe(200);
    const out = await post('/api/auth/sign-out', {}, '10.0.1.3', cookie);
    expect(out.status).toBe(200);
    expect((await request(app).get('/api/v1/me').set('Cookie', cookie)).status).toBe(401);
  });

  it('limits sign-in to 5 tries a minute per visitor, and another visitor is not affected', async () => {
    for (let i = 0; i < 5; i++)
      await post(
        '/api/auth/sign-in/email',
        { email: 'x@example.com', password: 'wrongwrong1' },
        '10.0.2.1',
      );
    const sixth = await post(
      '/api/auth/sign-in/email',
      { email: 'x@example.com', password: 'wrongwrong1' },
      '10.0.2.1',
    );
    expect(sixth.status).toBe(429);
    expect(sixth.body.error.code).toBe('RATE_LIMITED');
    expect(sixth.headers['retry-after']).toBeDefined();
    const other = await post(
      '/api/auth/sign-in/email',
      { email: 'x@example.com', password: 'wrongwrong1' },
      '10.0.2.2',
    );
    expect(other.status).toBe(401);
  });
});

describe('disabled accounts', () => {
  it('is refused with the ban message only after the right password, and its old session stops working', async () => {
    const signUp = await post(
      '/api/auth/sign-up/email',
      { name: 'Ed', email: 'ed@example.com', password: 'longenough1' },
      '10.0.3.1',
    );
    const cookie = cookieOf(signUp);
    await identity.setDisabled(signUp.body.user.id, true);
    expect((await request(app).get('/api/v1/me').set('Cookie', cookie)).status).toBe(401);
    const wrong = await post(
      '/api/auth/sign-in/email',
      { email: 'ed@example.com', password: 'wrongwrong1' },
      '10.0.3.2',
    );
    const right = await post(
      '/api/auth/sign-in/email',
      { email: 'ed@example.com', password: 'longenough1' },
      '10.0.3.2',
    );
    expect(wrong.body.code).toBe('INVALID_EMAIL_OR_PASSWORD');
    expect(right.status).toBe(403);
    expect(right.body.code).toBe('BANNED_USER');
  });
});

describe('roles', () => {
  it('keeps a shopper out of admin routes and lets an admin in', async () => {
    const shopper = await post(
      '/api/auth/sign-up/email',
      { name: 'Fi', email: 'fi@example.com', password: 'longenough1' },
      '10.0.4.1',
    );
    expect((await request(app).get('/api/v1/admin-only')).status).toBe(401);
    expect(
      (await request(app).get('/api/v1/admin-only').set('Cookie', cookieOf(shopper))).status,
    ).toBe(403);
    await identity.createUser({
      name: 'Gus',
      email: 'gus@example.com',
      password: 'longenough1',
      role: 'admin',
    });
    const admin = await post(
      '/api/auth/sign-in/email',
      { email: 'gus@example.com', password: 'longenough1' },
      '10.0.4.2',
    );
    expect(
      (await request(app).get('/api/v1/admin-only').set('Cookie', cookieOf(admin))).status,
    ).toBe(200);
  });

  it('cannot be promoted by the update-user call', async () => {
    const person = await post(
      '/api/auth/sign-up/email',
      { name: 'Hal', email: 'hal@example.com', password: 'longenough1' },
      '10.0.4.3',
    );
    const res = await post(
      '/api/auth/update-user',
      { name: 'Hal 2', role: 'admin' },
      '10.0.4.3',
      cookieOf(person),
    );
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect((await identity.getUser(person.body.user.id))?.role).toBe('shopper');
  });
});

describe('what the auth address exposes', () => {
  it("opens only the documented paths and refuses the library's admin and social routes", async () => {
    expect((await request(app).get('/api/auth/get-session')).status).toBe(200);
    for (const path of [
      '/api/auth/admin/list-users',
      '/api/auth/sign-in/social',
      '/api/auth/request-password-reset',
    ]) {
      const res = await post(path, {}, '10.0.5.1');
      expect(res.status, path).toBe(404);
    }
  });

  it('refuses a change that does not come from our own site', async () => {
    const res = await request(app)
      .post('/api/auth/sign-in/email')
      .set('Origin', 'https://evil.example')
      .send({ email: 'a@b.co', password: 'x' });
    expect(res.status).toBe(403);
  });
});
