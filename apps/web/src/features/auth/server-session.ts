import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { can, isStaff, type Permission } from '@playpeak/shared';
import { apiFetch } from '@/lib/api/server-fetch';
import { AUTH_PATHS } from './auth-paths';
import { logInAddress } from './safe-next';
import type { Identity } from './session-types';

/**
 * The signed-in person for Server Components, or `null`. Cached for one request, so a layout and the page under it
 * together make one call to the API.
 */
export const getServerSession = cache(async (): Promise<Identity | null> => {
  try {
    const response = await apiFetch(AUTH_PATHS.session);
    if (!response.ok) return null;
    const body = (await response.json()) as { user?: Identity } | null;
    return body?.user ?? null;
  } catch {
    return null;
  }
});

/**
 * For pages only a signed-in person may open: sends a visitor to log in and back. This is a convenience;
 * the API still checks the session on every request (docs/ARCHITECTURE.md section 5).
 */
export async function requireUser(returnTo: string): Promise<Identity> {
  const user = await getServerSession();
  if (!user) redirect(logInAddress(returnTo));
  return user;
}

/** For the admin area as a whole: a visitor logs in, and anyone who is not staff sees the not-found page. */
export async function requireStaff(returnTo: string): Promise<Identity> {
  const user = await requireUser(returnTo);
  if (!isStaff(user.role)) notFound();
  return user;
}

/**
 * For one admin page: a visitor logs in, and anyone without the permission sees the not-found page, so a page
 * says nothing about what exists (docs/specs/001). Every admin page calls this itself, not only the layout.
 */
export async function requirePermission(
  permission: Permission,
  returnTo: string,
): Promise<Identity> {
  const user = await requireUser(returnTo);
  if (!can(user.role, permission)) notFound();
  return user;
}

/** Sign up and log in send a signed-in person home. */
export async function redirectIfSignedIn(to = '/'): Promise<void> {
  if (await getServerSession()) redirect(to);
}
