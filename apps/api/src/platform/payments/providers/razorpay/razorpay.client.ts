const TIMEOUT_MS = 10_000;
const RETRY_PAUSES_MS = [300, 900];
const RETRY_STATUSES = new Set([429, 500, 502, 503, 504]);

/** A reply from Razorpay that was not a success. `description` is Razorpay's words: for our logs, never for a shopper. */
export class RazorpayError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly description: string,
  ) {
    super(`Razorpay answered ${status} ${code}`);
  }
}

export interface RazorpayClientOptions {
  keyId: string;
  keySecret: string;
  /** `https://api.razorpay.com` unless a test points it at a local stand-in. */
  baseUrl: string;
}

export interface Call {
  /** Sent again after a pause when Razorpay is busy or unreachable. Only for calls that are safe to repeat. */
  retry?: boolean;
  headers?: Record<string, string>;
}

interface Request extends Call {
  method: 'GET' | 'POST';
  path: string;
  body?: object;
}

const pause = (ms: number) =>
  new Promise<void>((done) => setTimeout(done, ms + Math.random() * 100));

async function failure(response: Response): Promise<RazorpayError> {
  const body = (await response.json().catch(() => ({}))) as {
    error?: { code?: string; description?: string };
  };
  return new RazorpayError(
    response.status,
    body.error?.code ?? 'UNKNOWN',
    body.error?.description ?? '',
  );
}

/** The few Razorpay calls we make, over plain `fetch` with a time limit (Q109). The secret never leaves this file. */
export function createRazorpayClient({ keyId, keySecret, baseUrl }: RazorpayClientOptions) {
  const authorization = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

  async function once({ method, path, body, headers }: Request) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        authorization,
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw await failure(response);
    return (await response.json()) as unknown;
  }

  async function send<T>(request: Request) {
    const pauses = request.retry ? RETRY_PAUSES_MS : [];
    for (let attempt = 0; ; attempt++) {
      try {
        return (await once(request)) as T;
      } catch (error) {
        const again = error instanceof RazorpayError ? RETRY_STATUSES.has(error.status) : true;
        const wait = pauses[attempt];
        if (!again || wait === undefined) throw error;
        await pause(wait);
      }
    }
  }

  return {
    get: <T>(path: string) => send<T>({ method: 'GET', path, retry: true }),
    post: <T>(path: string, body: object, call: Call = {}) =>
      send<T>({ method: 'POST', path, body, ...call }),
  };
}

export type RazorpayClient = ReturnType<typeof createRazorpayClient>;
