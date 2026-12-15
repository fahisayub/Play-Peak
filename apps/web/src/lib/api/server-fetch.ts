import { cookies } from 'next/headers';

const API_URL = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const SERVER_TIMEOUT_MS = 10_000;

/**
 * How Server Components call the API: one place, forwarding the visitor's session cookie and the
 * internal key (so public reads are not counted as one visitor). Never cached unless the caller says so.
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const cookieHeader = (await cookies()).toString();
  const headers = new Headers(init.headers);
  if (cookieHeader) headers.set('cookie', cookieHeader);
  const key = process.env.INTERNAL_API_KEY;
  if (key) headers.set('x-internal-key', key);
  return fetch(`${API_URL}${path}`, {
    cache: 'no-store',
    ...init,
    headers,
    signal: AbortSignal.timeout(SERVER_TIMEOUT_MS),
  });
}
