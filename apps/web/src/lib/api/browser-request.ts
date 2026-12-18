export type ApiResult<T> =
  | { ok: true; data: T; meta?: ResponseMeta }
  | { ok: false; status: number; code: string; message: string; fields?: Record<string, string> };

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** What `meta` holds: page totals for numbered lists, or the cursor for "Load more" lists. */
export interface ResponseMeta {
  total?: number;
  page?: number;
  pageCount?: number;
  nextCursor?: string | null;
  /** Payments list only: payments waiting for money to be returned. */
  refundsDue?: number;
}

export const NETWORK_MESSAGE = 'We could not reach the shop. Check your connection and try again.';

interface ErrorBody {
  error?: { code?: string; message?: string; fields?: Record<string, string> };
}

interface Envelope<T> extends ErrorBody {
  data?: T;
  meta?: ResponseMeta;
}

const failure = (status: number, error: ErrorBody['error'] = {}): ApiResult<never> => ({
  ok: false,
  status,
  code: error.code ?? 'INTERNAL',
  message: error.message ?? 'Something went wrong. Please try again.',
  ...(error.fields ? { fields: error.fields } : {}),
});

/** Turns an API answer into a result. A body that is not the API's shape still gives a usable message. */
function toResult<T>(ok: boolean, status: number, json: Envelope<T> | null): ApiResult<T> {
  if (ok && json && 'data' in json) {
    return { ok: true, data: json.data as T, ...(json.meta ? { meta: json.meta } : {}) };
  }
  return failure(status, json?.error);
}

const jsonInit = (body: unknown): RequestInit =>
  body === undefined
    ? {}
    : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };

/**
 * How the browser calls the API: its own address (`/api/...` is forwarded), the session cookie, JSON in and
 * out. It never throws; a failure comes back as `{ ok: false }` with the API's code and message.
 */
export async function apiRequest<T>(
  method: Method,
  path: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      ...jsonInit(body),
    });
    const json = (await response.json().catch(() => null)) as Envelope<T> | null;
    return toResult(response.ok, response.status, json);
  } catch {
    return { ok: false, status: 0, code: 'NETWORK', message: NETWORK_MESSAGE };
  }
}
