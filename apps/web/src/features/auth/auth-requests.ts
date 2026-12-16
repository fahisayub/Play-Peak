import type { Identity } from './session-types';
import { AUTH_PATHS, SESSION_CHANGED } from './auth-paths';
import { describeAuthFailure, type AuthFailure } from './auth-errors';

export type AuthResult = { ok: true } | ({ ok: false } & AuthFailure);

async function post(path: string, body: object): Promise<AuthResult> {
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      credentials: 'same-origin',
    });
    if (response.ok) {
      window.dispatchEvent(new Event(SESSION_CHANGED));
      return { ok: true };
    }
    return {
      ok: false,
      ...describeAuthFailure(response.status, await response.json().catch(() => null)),
    };
  } catch {
    return {
      ok: false,
      message: 'We could not reach the shop. Check your connection and try again.',
    };
  }
}

export const signUp = (input: { name: string; email: string; password: string }) =>
  post(AUTH_PATHS.signUp, input);
export const signIn = (input: { email: string; password: string }) =>
  post(AUTH_PATHS.signIn, input);
export const signOut = () => post(AUTH_PATHS.signOut, {});
export const updateName = (name: string) => post(AUTH_PATHS.updateName, { name });
/** Other devices are signed out, so a stolen session ends with the old password (ACC-1). */
export const changePassword = (input: { currentPassword: string; newPassword: string }) =>
  post(AUTH_PATHS.changePassword, { ...input, revokeOtherSessions: true });

/** The signed-in person, or `null`. Used by the header, which stays static and asks after the page loads. */
export async function fetchSession(): Promise<Identity | null> {
  const response = await fetch(AUTH_PATHS.session, {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error('Session check failed.');
  const body = (await response.json()) as { user?: Identity } | null;
  return body?.user ?? null;
}
