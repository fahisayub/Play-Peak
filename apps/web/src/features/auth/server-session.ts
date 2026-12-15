import { notFound, redirect } from 'next/navigation';
import { apiFetch } from '@/lib/api/server-fetch';
import { AUTH_PATHS } from './auth-paths';
import { logInAddress } from './safe-next';
import type { Identity } from './session-types';

/** The signed-in person for Server Components, or `null`. */
export async function getServerSession(): Promise<Identity | null> {
  try {
    const response = await apiFetch(AUTH_PATHS.session);
    if (!response.ok) return null;
    const body = (await response.json()) as { user?: Identity } | null;
    return body?.user ?? null;
  } catch {
    return null;
  }
}

/**
 * For pages only a signed-in person may open: sends a visitor to log in and back. This is a convenience;
 * the API still checks the session on every request (ARCHITECTURE.md section 5).
 */
export async function requireUser(returnTo: string): Promise<Identity> {
  const user = await getServerSession();
  if (!user) redirect(logInAddress(returnTo));
  return user;
}

/**
 * For admin pages: a shopper sees the not-found page, and the API answers 403 for them anyway.
 * @public The admin screens arrive in Phase 5.
 */
export async function requireAdmin(returnTo: string): Promise<Identity> {
  const user = await requireUser(returnTo);
  if (user.role !== 'admin') notFound();
  return user;
}

/** Sign up and log in send a signed-in person home. */
export async function redirectIfSignedIn(to = '/'): Promise<void> {
  if (await getServerSession()) redirect(to);
}
