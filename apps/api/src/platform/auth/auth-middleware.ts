import type { IncomingHttpHeaders } from 'node:http';
import type { RequestHandler } from 'express';
import { can, isStaff, type Permission } from '@playpeak/shared';
import { AppError } from '../http/app-error';
import type { Identity, IdentityProvider } from './identity.port';

// Express documents this global as the way to add a field to its request type.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by `requireSession` or `requireStaff`. Services receive `user.id` and use it in every owned query. */
      user?: Identity;
    }
  }
}

async function signedIn(identity: IdentityProvider, headers: IncomingHttpHeaders) {
  const session = await identity.currentSession(headers);
  if (!session) throw new AppError('UNAUTHENTICATED', 'Please log in.');
  if (session.user.disabled) throw new AppError('ACCOUNT_DISABLED', 'This account is disabled.');
  return session.user;
}

/** The signed-in person, whatever their role. A disabled account is refused everywhere. */
export function requireSession(identity: IdentityProvider): RequestHandler {
  return async (req, _res, next) => {
    try {
      req.user = await signedIn(identity, req.headers);
      next();
    } catch (error) {
      next(error);
    }
  };
}

/** Anyone with a staff role. The role comes from the database on every request, never from the request. */
export function requireStaff(identity: IdentityProvider): RequestHandler {
  return async (req, _res, next) => {
    try {
      const user = await signedIn(identity, req.headers);
      if (!isStaff(user.role)) throw new AppError('FORBIDDEN', "You can't open this page.");
      req.user = user;
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Put on every `/admin` route after `requireStaff` has run (docs/specs/001). Asks the shared permission map, so no
 * route names a role.
 */
export function requirePermission(permission: Permission): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(new AppError('UNAUTHENTICATED', 'Please log in.'));
    if (!can(req.user.role, permission))
      return next(new AppError('FORBIDDEN', "You can't open this page."));
    next();
  };
}
