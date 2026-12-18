import type { IncomingHttpHeaders } from 'node:http';
import { describe, expect, it } from 'vitest';
import type { UserRole } from '@playpeak/shared';
import { AppError } from '../http/app-error';
import type { IdentityProvider } from './identity.port';

export interface IdentityHarness {
  provider: IdentityProvider;
  /** Signs the person in the way a browser would and returns the headers it would send next. */
  signIn(email: string, password: string): Promise<IncomingHttpHeaders>;
}

const PASSWORD = 'correct-horse-1';
let counter = 0;
const unique = () => `person${Date.now()}${counter++}`;

async function refusedWith(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return 'no error';
  } catch (error) {
    return error instanceof AppError ? error.code : `other: ${String(error)}`;
  }
}

/** Every IdentityProvider adapter must pass this suite (Q47, docs/RULES.md §5). */
export function identityProviderContract(
  name: string,
  create: () => Promise<IdentityHarness>,
): void {
  describe(`IdentityProvider contract: ${name}`, () => {
    async function setup() {
      const harness = await create();
      const make = (role?: UserRole, label = unique()) =>
        harness.provider.createUser({
          name: `Name ${label}`,
          email: `${label}@Example.com`,
          password: PASSWORD,
          role,
        });
      return { ...harness, make };
    }

    it('creates a shopper by default, lowercases the email and refuses a repeated one', async () => {
      const { provider, make } = await setup();
      const person = await make(undefined, 'sam');
      expect(person).toMatchObject({ role: 'shopper', email: 'sam@example.com', disabled: false });
      expect(person.id).toMatch(/\S+/);
      expect(
        await refusedWith(
          provider.createUser({ name: 'Other', email: 'SAM@example.com', password: PASSWORD }),
        ),
      ).toBe('DUPLICATE');
    });

    it('finds a person by id, and answers null for an unknown or malformed id', async () => {
      const { provider, make } = await setup();
      const person = await make();
      expect((await provider.getUser(person.id))?.email).toBe(person.email);
      expect(await provider.getUser('000000000000000000000000')).toBeNull();
      expect(await provider.getUser('not-an-id')).toBeNull();
    });

    it('fetches many at once and skips ids that are unknown or malformed', async () => {
      const { provider, make } = await setup();
      const [a, b] = [await make(), await make()];
      const found = await provider.getUsersByIds([a.id, b.id, '000000000000000000000000', 'junk']);
      expect(found.map((p) => p.id).sort()).toEqual([a.id, b.id].sort());
      expect(await provider.getUsersByIds([])).toEqual([]);
    });

    it('lists people with a search, a page size and a cursor, with no repeats', async () => {
      const { provider, make } = await setup();
      const tag = unique();
      for (let i = 0; i < 5; i++) await make(undefined, `${tag}n${i}`);
      const first = await provider.listUsers({ q: tag, limit: 2 });
      expect(first.users).toHaveLength(2);
      expect(first.nextCursor).not.toBeNull();
      const second = await provider.listUsers({ q: tag, limit: 2, cursor: first.nextCursor! });
      const third = await provider.listUsers({ q: tag, limit: 2, cursor: second.nextCursor! });
      const ids = [...first.users, ...second.users, ...third.users].map((p) => p.id);
      expect(new Set(ids).size).toBe(5);
      expect(third.nextCursor).toBeNull();
      expect((await provider.listUsers({ q: 'no-such-person-xyz', limit: 5 })).users).toEqual([]);
    });

    it('checks a password and says no for a wrong one or an unknown person', async () => {
      const { provider, make } = await setup();
      const person = await make();
      expect(await provider.verifyPassword(person.id, PASSWORD)).toBe(true);
      expect(await provider.verifyPassword(person.id, 'wrong-password-1')).toBe(false);
      expect(await provider.verifyPassword('000000000000000000000000', PASSWORD)).toBe(false);
    });

    it('reads the signed-in person from the request headers, and nobody without them', async () => {
      const { provider, make, signIn } = await setup();
      const person = await make();
      expect(await provider.currentSession({})).toBeNull();
      const session = await provider.currentSession(await signIn(person.email, PASSWORD));
      expect(session?.user.id).toBe(person.id);
      expect(session?.sessionId).toBeTruthy();
    });

    it('changes a role, and the next read and the next request see it', async () => {
      const { provider, make, signIn } = await setup();
      const person = await make('shopper');
      const headers = await signIn(person.email, PASSWORD);
      await provider.setRole(person.id, 'manager');
      expect((await provider.getUser(person.id))?.role).toBe('manager');
      expect((await provider.currentSession(headers))?.user.role).toBe('manager');
      await provider.setRole(person.id, 'shopper');
      expect((await provider.currentSession(headers))?.user.role).toBe('shopper');
    });

    it('lists only people with the asked roles, and never a closed account', async () => {
      const { provider, make } = await setup();
      const label = unique();
      const manager = await make('manager', `${label}m`);
      const admin = await make('admin', `${label}a`);
      await make('shopper', `${label}s`);
      const closed = await make('manager', `${label}c`);
      await provider.anonymise(closed.id);
      const { users } = await provider.listUsers({
        q: label,
        roles: ['manager', 'admin'],
        limit: 10,
      });
      expect(users.map((user) => user.id).sort()).toEqual([manager.id, admin.id].sort());
    });

    it('ends every session when asked', async () => {
      const { provider, make, signIn } = await setup();
      const person = await make();
      const headers = await signIn(person.email, PASSWORD);
      expect(await provider.currentSession(headers)).not.toBeNull();
      await provider.revokeSessions(person.id);
      expect(await provider.currentSession(headers)).toBeNull();
    });

    it('disables a person and ends their sessions, and can enable them again', async () => {
      const { provider, make, signIn } = await setup();
      const person = await make();
      const headers = await signIn(person.email, PASSWORD);
      await provider.setDisabled(person.id, true);
      expect((await provider.getUser(person.id))?.disabled).toBe(true);
      expect(await provider.currentSession(headers)).toBeNull();
      await provider.setDisabled(person.id, false);
      expect((await provider.getUser(person.id))?.disabled).toBe(false);
      expect(await provider.currentSession(await signIn(person.email, PASSWORD))).not.toBeNull();
    });

    it('anonymises: no sessions, no password, no name or email, and the email can be used again', async () => {
      const { provider, make, signIn } = await setup();
      const person = await make(undefined, 'closing');
      const headers = await signIn(person.email, PASSWORD);
      await provider.anonymise(person.id);
      const after = await provider.getUser(person.id);
      expect(after?.email).not.toBe(person.email);
      expect(after?.name).not.toBe(person.name);
      expect(after?.disabled).toBe(true);
      expect(after?.closedAt).toBeInstanceOf(Date);
      expect(await provider.currentSession(headers)).toBeNull();
      expect(await provider.verifyPassword(person.id, PASSWORD)).toBe(false);
      expect(
        (await provider.createUser({ name: 'New', email: person.email, password: PASSWORD })).id,
      ).not.toBe(person.id);
    });

    it('counts admins who are not disabled or closed', async () => {
      const { provider, make } = await setup();
      const before = await provider.countAdmins();
      const a = await make('admin');
      const b = await make('admin');
      await make('shopper');
      expect(await provider.countAdmins()).toBe(before + 2);
      await provider.setDisabled(a.id, true);
      await provider.anonymise(b.id);
      expect(await provider.countAdmins()).toBe(before);
    });
  });
}
