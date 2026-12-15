const API_URL = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const SERVER_TIMEOUT_MS = 10_000;

/**
 * For public reads such as the catalogue: no cookies are sent, so the page does not depend on who is
 * looking. The internal key stops these server calls being counted as one visitor by the rate limiter.
 */
export async function publicFetch(path: string): Promise<Response> {
  const headers = new Headers();
  const key = process.env.INTERNAL_API_KEY;
  if (key) headers.set('x-internal-key', key);
  return fetch(`${API_URL}${path}`, {
    cache: 'no-store',
    headers,
    signal: AbortSignal.timeout(SERVER_TIMEOUT_MS),
  });
}
