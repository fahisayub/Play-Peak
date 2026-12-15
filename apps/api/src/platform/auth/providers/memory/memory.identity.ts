import { randomUUID } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import type { RequestHandler } from 'express';
import { AppError } from '../../../http/app-error';
import type { Identity, IdentityProvider } from '../../identity.port';

interface StoredUser extends Identity {
  password: string | null;
}

export const FAKE_SESSION_HEADER = 'x-fake-session';

export interface MemoryIdentity extends IdentityProvider {
  /** Test helper: returns the headers a signed-in browser would send. */
  signIn(email: string, password: string): Promise<IncomingHttpHeaders>;
}

interface Store {
  users: Map<string, StoredUser>;
  sessions: Map<string, string>;
  nextId: number;
}

const strip = ({ password: _password, ...identity }: StoredUser): Identity => identity;

function revoke(store: Store, userId: string): void {
  for (const [token, owner] of store.sessions) if (owner === userId) store.sessions.delete(token);
}

const byEmail = (store: Store, email: string) =>
  [...store.users.values()].find((user) => user.email === email);

function accountOperations(store: Store) {
  return {
    async createUser({
      name,
      email,
      password,
      role = 'shopper',
    }: Parameters<IdentityProvider['createUser']>[0]) {
      const clean = email.trim().toLowerCase();
      if (byEmail(store, clean)) throw new AppError('DUPLICATE', 'That email is already in use.');
      const id = (store.nextId++).toString(16).padStart(24, '0');
      const user: StoredUser = {
        id,
        name,
        email: clean,
        role,
        disabled: false,
        createdAt: new Date(),
        password,
      };
      store.users.set(id, user);
      return strip(user);
    },
    async verifyPassword(userId: string, password: string) {
      const user = store.users.get(userId);
      return Boolean(user?.password && user.password === password);
    },
    async anonymise(userId: string) {
      const user = store.users.get(userId);
      if (!user) return;
      revoke(store, userId);
      const closed = {
        name: 'Closed account',
        email: `closed-${user.id}@closed.invalid`,
        password: null,
      };
      Object.assign(user, { ...closed, disabled: true, closedAt: new Date() });
    },
  };
}

function sessionOperations(store: Store) {
  return {
    async signIn(email: string, password: string) {
      const user = byEmail(store, email.toLowerCase());
      if (!user || user.password !== password || user.disabled) {
        throw new AppError('UNAUTHENTICATED', 'Wrong email or password.');
      }
      const token = randomUUID();
      store.sessions.set(token, user.id);
      return { [FAKE_SESSION_HEADER]: token };
    },
    async setDisabled(userId: string, disabled: boolean) {
      const user = store.users.get(userId);
      if (!user) return;
      user.disabled = disabled;
      if (disabled) revoke(store, userId);
    },
    async revokeSessions(userId: string) {
      revoke(store, userId);
    },
  };
}

function readOperations(store: Store) {
  return {
    async getUser(userId: string) {
      const user = store.users.get(userId);
      return user ? strip(user) : null;
    },
    async getUsersByIds(ids: readonly string[]) {
      return ids.flatMap((id) => (store.users.has(id) ? [strip(store.users.get(id)!)] : []));
    },
    async listUsers({ q, cursor, limit }: Parameters<IdentityProvider['listUsers']>[0]) {
      const needle = q?.toLowerCase();
      const all = [...store.users.values()]
        .filter(
          (user) =>
            !needle || user.name.toLowerCase().includes(needle) || user.email.includes(needle),
        )
        .sort((a, b) => (a.id < b.id ? 1 : -1))
        .filter((user) => !cursor || user.id < cursor);
      const page = all.slice(0, limit);
      const last = page[page.length - 1];
      return { users: page.map(strip), nextCursor: all.length > limit && last ? last.id : null };
    },
    async countAdmins() {
      return [...store.users.values()].filter((user) => user.role === 'admin' && !user.disabled)
        .length;
    },
  };
}

/** Keeps people and sessions in memory, for tests of the code that uses the port. */
export function createMemoryIdentity(): MemoryIdentity {
  const store: Store = { users: new Map(), sessions: new Map(), nextId: 1 };

  async function currentSession(headers: IncomingHttpHeaders) {
    const token = headers[FAKE_SESSION_HEADER];
    const userId = typeof token === 'string' ? store.sessions.get(token) : undefined;
    const user = userId ? store.users.get(userId) : undefined;
    return user && typeof token === 'string' ? { user: strip(user), sessionId: token } : null;
  }

  return {
    httpHandler: ((_req, res) => void res.status(404).end()) as RequestHandler,
    currentSession,
    async requireRole(headers, role) {
      const session = await currentSession(headers);
      if (!session) throw new AppError('UNAUTHENTICATED', 'Please log in.');
      if (session.user.disabled)
        throw new AppError('ACCOUNT_DISABLED', 'This account is disabled.');
      if (session.user.role !== role) throw new AppError('FORBIDDEN', "You can't open this page.");
      return session.user;
    },
    ...accountOperations(store),
    ...sessionOperations(store),
    ...readOperations(store),
  };
}
