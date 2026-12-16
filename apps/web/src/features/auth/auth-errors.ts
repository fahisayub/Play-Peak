export interface AuthFailure {
  message: string;
  fields?: Record<string, string>;
}

const BY_CODE: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email or password isn't right.",
  BANNED_USER: 'This account is disabled.',
  USER_ALREADY_EXISTS: 'An account with this email already exists.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'An account with this email already exists.',
  INVALID_PASSWORD: "That password isn't right.",
  PASSWORD_TOO_SHORT: 'Use 8 or more characters.',
  RATE_LIMITED: 'Too many tries. Please wait a moment and try again.',
};

const GENERAL = 'Something went wrong. Please try again.';

interface ErrorBody {
  code?: string;
  error?: { code?: string; message?: string; fields?: Record<string, string> };
}

const asBody = (body: unknown): ErrorBody =>
  typeof body === 'object' && body !== null ? (body as ErrorBody) : {};

function fieldFailure(body: ErrorBody): AuthFailure | null {
  const fields = body.error?.fields;
  if (!fields || !Object.keys(fields).length) return null;
  return { message: body.error?.message ?? GENERAL, fields };
}

/**
 * Turns an answer from the sign-in routes into words for the person. Two shapes arrive: the library's own
 * `{ code, message }` and ours `{ error: { code, message, fields } }`. Technical wording never reaches the screen.
 */
export function describeAuthFailure(status: number, raw: unknown): AuthFailure {
  const body = asBody(raw);
  const code = body.error?.code ?? body.code;
  const known = code ? BY_CODE[code] : undefined;
  if (fieldFailure(body)) return fieldFailure(body) as AuthFailure;
  if (known) return { message: known };
  return { message: status === 429 ? (BY_CODE.RATE_LIMITED as string) : GENERAL };
}
