import { redirect } from 'next/navigation';
import { logInAddress } from '@/features/auth/safe-next';
import { apiFetch } from './server-fetch';

/** The shop's data about the signed-in person could not be loaded. Pages show a short message and a retry. */
export class AccountDataUnavailableError extends Error {
  constructor(path: string, status?: number) {
    super(`Could not read ${path}${status ? ` (${status})` : ''}`);
    this.name = 'AccountDataUnavailableError';
  }
}

export interface SignedInRead<T> {
  data: T;
  meta?: { total: number; page: number; pageCount: number };
}

/**
 * For Server Components: reads one of the signed-in person's own resources. A lost session sends them to log in
 * and back, a 404 gives `null`, and anything else throws so the page can offer a retry.
 */
export async function readSignedIn<T>(
  path: string,
  returnTo: string,
): Promise<SignedInRead<T> | null> {
  let response: Response;
  try {
    response = await apiFetch(path);
  } catch {
    throw new AccountDataUnavailableError(path);
  }
  if (response.status === 401) redirect(logInAddress(returnTo));
  if (response.status === 404) return null;
  if (!response.ok) throw new AccountDataUnavailableError(path, response.status);
  return (await response.json()) as SignedInRead<T>;
}
