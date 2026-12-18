const PRIVATE_PARAMS = ['age', 'q'];

/** `/orders/65ab...` and `/checkout/confirmation/65ab...` become `/orders/:id`, so a record id never leaves the site. */
const RECORD_ID = /\/[a-f\d]{24}(?=\/|$)/gi;

/**
 * The page address as an analytics tool may see it: the search words and the child's age are removed, and so
 * are record ids (docs/OPERATIONS.md section 7). The other filters stay, because they say what shoppers look for.
 */
export function cleanPath(path: string): string {
  const url = new URL(path, 'https://shop.invalid');
  for (const name of PRIVATE_PARAMS) url.searchParams.delete(name);
  const query = url.searchParams.toString();
  return `${url.pathname.replace(RECORD_ID, '/:id')}${query ? `?${query}` : ''}`;
}

/** Pages where no tool runs at all: the admin screens. */
export const isAdminPath = (path: string): boolean => /^\/admin(\/|$)/.test(path);

const RECORDABLE = [
  /^\/$/,
  /^\/products(\/|$)/,
  /^\/category\//,
  /^\/cart$/,
  /^\/(about|contact|privacy|terms|shipping-returns)$/,
];

/** Clarity records screens only where no account or payment detail can show (docs/OPERATIONS.md section 7). */
export const mayRecord = (path: string): boolean =>
  RECORDABLE.some((pattern) => pattern.test(new URL(path, 'https://shop.invalid').pathname));
