import type { IncomingHttpHeaders } from 'node:http';
import type { RequestHandler } from 'express';
import type { UserRole } from '@playpeak/shared';
import type { TransactionHandle } from '../database/database.port';

/** What the rest of the API may know about a person. Never a password hash or a vendor field. */
export interface Identity {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  disabled: boolean;
  createdAt: Date;
  closedAt?: Date;
}

export interface SessionInfo {
  user: Identity;
  sessionId: string;
}

export interface ListUsersInput {
  q?: string;
  /** Only people with one of these roles, and never a closed account. */
  roles?: readonly UserRole[];
  /** The id of the last user on the previous page. */
  cursor?: string;
  limit: number;
}

export interface NewUser {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}

/**
 * Our interface for people and sessions (Q47). Everything account, admin, order and review code needs
 * about people goes through it, so only an adapter knows the sign-in library's tables.
 */
export interface IdentityProvider {
  /** Express handler for the library's own routes, mounted at `/api/auth/*splat` before the JSON parser. */
  readonly httpHandler: RequestHandler;
  currentSession(headers: IncomingHttpHeaders): Promise<SessionInfo | null>;
  /** Changes a person's role. The rules about who may (last admin, own role) live in the team service. */
  setRole(userId: string, role: UserRole, tx?: TransactionHandle): Promise<void>;
  revokeSessions(userId: string): Promise<void>;
  /** Disabling also ends the person's sessions. */
  setDisabled(userId: string, disabled: boolean): Promise<void>;
  getUser(userId: string): Promise<Identity | null>;
  /** One call for a whole list: never a query per row. Unknown ids are skipped. */
  getUsersByIds(userIds: readonly string[]): Promise<Identity[]>;
  listUsers(input: ListUsersInput): Promise<{ users: Identity[]; nextCursor: string | null }>;
  verifyPassword(userId: string, password: string): Promise<boolean>;
  /** Closes the account: ends sessions, removes the password, scrubs name and email, sets `closedAt`. */
  anonymise(userId: string): Promise<void>;
  countAdmins(): Promise<number>;
  /** Not one of the ten above: creating a person on the server, used by the seed script and tests. */
  createUser(user: NewUser): Promise<Identity>;
}
