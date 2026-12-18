/** Every size and count that more than one place must agree on (docs/DATA-MODEL.md §4 and §6). */
export const PAGE_SIZES = {
  products: { default: 12, max: 48 },
  orders: { default: 12, max: 50 },
  adminProducts: { default: 20, max: 100 },
  adminCursor: { default: 20, max: 100 },
  reviews: { default: 10, max: 50 },
} as const;

export const TEXT_LIMITS = {
  userName: 80,
  email: 254,
  searchQuery: 80,
  categoryName: 40,
  categoryDescription: 300,
  productName: 120,
  productDescription: 2000,
  brand: 60,
  sku: 40,
  imageAlt: 160,
  addressName: 80,
  addressLine: 200,
  city: 60,
  reviewTitle: 80,
  reviewBody: 1000,
} as const;

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export const CART_LIMITS = { lines: 50, quantity: 10 } as const;
export const ADDRESSES_PER_USER = 10;
export const PRODUCT_IMAGES = { min: 1, max: 6 } as const;

export const UPLOAD = {
  maxBytes: 2 * 1024 * 1024,
  contentTypes: ['image/jpeg', 'image/png', 'image/webp'],
  urlValidSeconds: 300,
} as const;

export const REQUEST_BODY_LIMIT_BYTES = 100 * 1024;
export const QUERY_TIMEOUT_MS = 5_000;
export const VENDOR_TIMEOUT_MS = 10_000;
export const SESSION_DAYS = 7;
export const DEFAULT_CURRENCY = 'INR';
export const DEFAULT_COUNTRY = 'IN';
export const DEFAULT_TIME_ZONE = 'Asia/Kolkata';
