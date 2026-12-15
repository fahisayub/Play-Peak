import type { IncomingHttpHeaders } from 'node:http';
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node';
import { Types, type Connection, type mongo } from 'mongoose';
import type { UserRole } from '@playpeak/shared';
import { AppError } from '../../../http/app-error';
import type { Identity, IdentityProvider } from '../../identity.port';
import {
  createBetterAuth,
  type BetterAuthInstance,
  type BetterAuthSettings,
} from './better-auth.config';

const CLOSED_NAME = 'Closed account';
const MAX_PAGE = 100;

const isObjectId = (value: string): boolean => /^[a-f0-9]{24}$/i.test(value);
const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function toIdentity(doc: mongo.Document): Identity {
  return {
    id: String(doc._id),
    name: String(doc.name),
    email: String(doc.email),
    role: (doc.role === 'admin' ? 'admin' : 'shopper') as UserRole,
    disabled: Boolean(doc.banned),
    createdAt: new Date(doc.createdAt),
    ...(doc.closedAt ? { closedAt: new Date(doc.closedAt) } : {}),
  };
}

type Users = () => mongo.Collection;
type Context = BetterAuthInstance['$context'];
type Readers = Pick<IdentityProvider, 'getUser' | 'getUsersByIds' | 'listUsers' | 'countAdmins'>;
type Sessions = Pick<
  IdentityProvider,
  'currentSession' | 'requireRole' | 'revokeSessions' | 'setDisabled'
>;
type Accounts = Pick<IdentityProvider, 'verifyPassword' | 'anonymise' | 'createUser'>;

/** Reading people: our own queries on the library's `user` collection, never a query per row. */
function readers(users: Users): Readers {
  return {
    async getUser(userId) {
      if (!isObjectId(userId)) return null;
      const doc = await users().findOne({ _id: new Types.ObjectId(userId) });
      return doc ? toIdentity(doc) : null;
    },
    async getUsersByIds(userIds) {
      const ids = userIds.filter(isObjectId).map((id) => new Types.ObjectId(id));
      if (!ids.length) return [];
      return (
        await users()
          .find({ _id: { $in: ids } })
          .toArray()
      ).map(toIdentity);
    },
    async listUsers({ q, cursor, limit }) {
      const size = Math.min(limit, MAX_PAGE);
      const filter: mongo.Document = {};
      if (q) {
        const pattern = new RegExp(escapeRegex(q), 'i');
        filter.$or = [{ name: pattern }, { email: pattern }];
      }
      if (cursor && isObjectId(cursor)) filter._id = { $lt: new Types.ObjectId(cursor) };
      const docs = await users()
        .find(filter)
        .sort({ _id: -1 })
        .limit(size + 1)
        .toArray();
      const page = docs.slice(0, size);
      const last = page[size - 1];
      return {
        users: page.map(toIdentity),
        nextCursor: docs.length > size && last ? String(last._id) : null,
      };
    },
    async countAdmins() {
      return users().countDocuments({
        role: 'admin',
        banned: { $ne: true },
        closedAt: { $exists: false },
      });
    },
  };
}

/** Sessions and roles. A disabled person's sessions are ended, so they are refused at once. */
function sessions(auth: BetterAuthInstance, users: Users, context: () => Context): Sessions {
  async function currentSession(headers: IncomingHttpHeaders) {
    const result = await auth.api.getSession({ headers: fromNodeHeaders(headers) });
    if (!result) return null;
    const doc = await users().findOne({ _id: new Types.ObjectId(result.user.id) });
    return doc ? { user: toIdentity(doc), sessionId: result.session.id } : null;
  }
  return {
    currentSession,
    async requireRole(headers, role) {
      const session = await currentSession(headers);
      if (!session) throw new AppError('UNAUTHENTICATED', 'Please log in.');
      if (session.user.disabled)
        throw new AppError('ACCOUNT_DISABLED', 'This account is disabled.');
      if (session.user.role !== role) throw new AppError('FORBIDDEN', "You can't open this page.");
      return session.user;
    },
    async revokeSessions(userId) {
      await (await context()).internalAdapter.deleteUserSessions(userId);
    },
    async setDisabled(userId, disabled) {
      const { internalAdapter } = await context();
      await internalAdapter.updateUser(userId, {
        banned: disabled,
        banReason: disabled ? 'disabled' : null,
      });
      if (disabled) await internalAdapter.deleteUserSessions(userId);
    },
  };
}

/** Passwords, closing an account and creating a person on the server. */
function accounts(users: Users, context: () => Context): Accounts {
  return {
    async verifyPassword(userId, password) {
      if (!isObjectId(userId)) return false;
      const ctx = await context();
      const found = await ctx.internalAdapter.findAccounts(userId);
      const hash = found.find((account) => account.providerId === 'credential')?.password;
      return hash ? ctx.password.verify({ hash, password }) : false;
    },
    async anonymise(userId) {
      const { internalAdapter } = await context();
      await internalAdapter.deleteUserSessions(userId);
      await internalAdapter.deleteAccounts(userId);
      await internalAdapter.updateUser(userId, {
        name: CLOSED_NAME,
        email: `closed-${userId}@closed.invalid`,
        banned: true,
        banReason: 'closed',
        closedAt: new Date(),
      });
    },
    async createUser({ name, email, password, role = 'shopper' }) {
      const ctx = await context();
      const clean = email.trim().toLowerCase();
      if (await ctx.internalAdapter.findUserByEmail(clean)) {
        throw new AppError('DUPLICATE', 'That email is already in use.');
      }
      const created = await ctx.internalAdapter.createUser(
        { name, email: clean, emailVerified: false, role, banned: false },
        { method: 'admin' },
      );
      await ctx.internalAdapter.linkAccount({
        userId: created.id,
        providerId: 'credential',
        accountId: created.id,
        password: await ctx.password.hash(password),
      });
      return toIdentity((await users().findOne({ _id: new Types.ObjectId(created.id) }))!);
    },
  };
}

export interface BetterAuthIdentity {
  provider: IdentityProvider;
  /** Needed by tests, which sign in the way a browser does. */
  auth: BetterAuthInstance;
}

export function createBetterAuthIdentity(
  connection: Connection,
  settings: BetterAuthSettings,
): BetterAuthIdentity {
  const auth = createBetterAuth(connection, settings);
  const users: Users = () => connection.getClient().db(connection.name).collection('user');
  const context = () => auth.$context;
  const provider: IdentityProvider = {
    httpHandler: toNodeHandler(auth),
    ...sessions(auth, users, context),
    ...readers(users),
    ...accounts(users, context),
  };
  return { provider, auth };
}
