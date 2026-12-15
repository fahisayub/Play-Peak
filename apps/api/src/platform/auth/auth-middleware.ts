import type { RequestHandler } from 'express';
import type { UserRole } from '@playpeak/shared';
import { AppError } from '../http/app-error';
import type { Identity, IdentityProvider } from './identity.port';

// Express documents this global as the way to add a field to its request type.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by `requireSession` or `requireRole`. Services receive `user.id` and use it in every owned query. */
      user?: Identity;
    }
  }
}

/** The signed-in person, shopper or admin. A disabled account is refused everywhere. */
export function requireSession(identity: IdentityProvider): RequestHandler {
  return async (req, _res, next) => {
    try {
      const session = await identity.currentSession(req.headers);
      if (!session) throw new AppError('UNAUTHENTICATED', 'Please log in.');
      if (session.user.disabled)
        throw new AppError('ACCOUNT_DISABLED', 'This account is disabled.');
      req.user = session.user;
      next();
    } catch (error) {
      next(error);
    }
  };
}

/** Admin-only (or shopper-only) routes. The role comes from the database, never from the request. */
export function requireRole(identity: IdentityProvider, role: UserRole): RequestHandler {
  return async (req, _res, next) => {
    try {
      req.user = await identity.requireRole(req.headers, role);
      next();
    } catch (error) {
      next(error);
    }
  };
}
