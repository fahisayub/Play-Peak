import { afterAll, describe, expect, it } from 'vitest';
import { connectDatabase, type MongoDatabase } from '../database';
import { testSettings } from '../../../test/test-settings';
import { fromNodeHeaders } from 'better-auth/node';
import { identityProviderContract } from './identity.contract';
import { createBetterAuthIdentity } from './providers/better-auth/better-auth.identity';
import { createMemoryIdentity } from './providers/memory/memory.identity';

const open: MongoDatabase[] = [];
afterAll(async () => {
  for (const db of open) {
    await db.connection.dropDatabase();
    await db.close();
  }
});

identityProviderContract('memory', async () => {
  const provider = createMemoryIdentity();
  return { provider, signIn: provider.signIn };
});

async function betterAuthHarness() {
  const settings = testSettings();
  const db = await connectDatabase(settings.MONGODB_URI);
  open.push(db);
  const { provider, auth } = createBetterAuthIdentity(db.connection, {
    secret: settings.BETTER_AUTH_SECRET,
    baseUrl: settings.BETTER_AUTH_URL,
    production: false,
  });
  return {
    provider,
    db,
    auth,
    async signIn(email: string, password: string) {
      const response = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
      const cookies = response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';')[0])
        .join('; ');
      return { cookie: cookies };
    },
  };
}

identityProviderContract('better-auth', betterAuthHarness);

describe('Better Auth specifics', () => {
  it('refuses a role in the request body, so our own sign-up route must strip it', async () => {
    const { auth } = await betterAuthHarness();
    await expect(
      auth.api.signUpEmail({
        body: {
          name: 'A',
          email: 'a@example.com',
          password: 'longenough1',
          role: 'admin',
        } as never,
      }),
    ).rejects.toMatchObject({ body: { code: 'FIELD_NOT_ALLOWED' } });
  });

  it('gives a banned person the same error as anyone for a wrong password, and the ban message only for a right one', async () => {
    const { provider, auth } = await betterAuthHarness();
    const person = await provider.createUser({
      name: 'B',
      email: 'b@example.com',
      password: 'longenough1',
    });
    await provider.setDisabled(person.id, true);
    const wrong = await auth.api
      .signInEmail({ body: { email: 'b@example.com', password: 'wrongwrong1' } })
      .catch((e) => e);
    const right = await auth.api
      .signInEmail({ body: { email: 'b@example.com', password: 'longenough1' } })
      .catch((e) => e);
    const unknown = await auth.api
      .signInEmail({ body: { email: 'nobody@example.com', password: 'wrongwrong1' } })
      .catch((e) => e);
    expect(wrong.body.code).toBe('INVALID_EMAIL_OR_PASSWORD');
    expect(unknown.body.code).toBe(wrong.body.code);
    expect(unknown.body.message).toBe(wrong.body.message);
    expect(right.body.code).toBe('BANNED_USER');
  });

  it('stores people in the singular collections with ObjectId ids, never a plain password', async () => {
    const { provider, db } = await betterAuthHarness();
    await provider.createUser({ name: 'C', email: 'c@example.com', password: 'longenough1' });
    const raw = await db.connection
      .getClient()
      .db(db.connection.name)
      .collection('user')
      .findOne({ email: 'c@example.com' });
    expect(raw?._id.constructor.name).toBe('ObjectId');
    const account = await db.connection
      .getClient()
      .db(db.connection.name)
      .collection('account')
      .findOne({ userId: raw?._id });
    expect(account?.password).toBeTruthy();
    expect(account?.password).not.toContain('longenough1');
  });

  it('sends the session cookie as HttpOnly and SameSite=Lax', async () => {
    const { provider, auth } = await betterAuthHarness();
    await provider.createUser({ name: 'D', email: 'd@example.com', password: 'longenough1' });
    const response = await auth.api.signInEmail({
      body: { email: 'd@example.com', password: 'longenough1' },
      asResponse: true,
    });
    const cookie = response.headers.getSetCookie().join('\n');
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Max-Age=604800/);
    expect(fromNodeHeaders({ cookie: 'a=b' }).get('cookie')).toBe('a=b');
  });
});
