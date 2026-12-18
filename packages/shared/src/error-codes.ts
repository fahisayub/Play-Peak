/** Every error code the API can send, with the HTTP status it travels with (docs/API.md §1). */
export const ERROR_CODES = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  ACCOUNT_DISABLED: 403,
  NOT_FOUND: 404,
  OUT_OF_STOCK: 409,
  STOCK_RESERVED: 409,
  CART_CHANGED: 409,
  PRODUCT_UNAVAILABLE: 409,
  PAYMENT_FAILED: 409,
  INVALID_STATE: 409,
  DUPLICATE: 409,
  CATEGORY_IN_USE: 409,
  STALE_VERSION: 409,
  STALE_STOCK: 409,
  LIMIT_REACHED: 409,
  REVIEW_NOT_ALLOWED: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  LOOKUP_UNAVAILABLE: 503,
  SUMMARY_UNAVAILABLE: 503,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export function statusForCode(code: ErrorCode): number {
  return ERROR_CODES[code];
}

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string; fields?: Record<string, string> };
}
