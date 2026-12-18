import type { Permission } from './permissions';

/** Who may open a page: a signed-in person, anyone on the team, or someone with one permission. */
export type PageAccess = 'user' | 'staff' | Permission;

export interface PrivatePage {
  /** The folder path under `app/`, with dynamic parts in brackets, as Next.js names it. */
  route: string;
  /** A real-looking address for tests to open (a made-up id for pages that take one). */
  sample: string;
  access: PageAccess;
}

const ID = 'a'.repeat(24);

/**
 * Every page that is not for the public, and who may open it (docs/specs/001). Two tests read this list: one fails when a
 * page under a private folder is missing from it or does not check its access, and the end-to-end test opens every
 * entry as each kind of person. A new private page goes here first.
 */
export const PRIVATE_PAGES: readonly PrivatePage[] = [
  { route: '/cart', sample: '/cart', access: 'user' },
  { route: '/checkout', sample: '/checkout', access: 'user' },
  {
    route: '/checkout/processing/[paymentId]',
    sample: `/checkout/processing/${ID}`,
    access: 'user',
  },
  {
    route: '/checkout/confirmation/[orderId]',
    sample: `/checkout/confirmation/${ID}`,
    access: 'user',
  },
  { route: '/orders', sample: '/orders', access: 'user' },
  { route: '/orders/[id]', sample: `/orders/${ID}`, access: 'user' },
  { route: '/account', sample: '/account', access: 'user' },
  { route: '/addresses', sample: '/addresses', access: 'user' },
  { route: '/admin', sample: '/admin', access: 'staff' },
  { route: '/admin/products', sample: '/admin/products', access: 'catalogue:manage' },
  { route: '/admin/products/new', sample: '/admin/products/new', access: 'catalogue:manage' },
  { route: '/admin/products/[id]', sample: `/admin/products/${ID}`, access: 'catalogue:manage' },
  { route: '/admin/categories', sample: '/admin/categories', access: 'catalogue:manage' },
  { route: '/admin/orders', sample: '/admin/orders', access: 'orders:manage' },
  { route: '/admin/orders/[id]', sample: `/admin/orders/${ID}`, access: 'orders:manage' },
  { route: '/admin/payments', sample: '/admin/payments', access: 'payments:view' },
  { route: '/admin/payments/[id]', sample: `/admin/payments/${ID}`, access: 'payments:view' },
  { route: '/admin/reviews', sample: '/admin/reviews', access: 'reviews:moderate' },
  { route: '/admin/customers', sample: '/admin/customers', access: 'customers:view' },
  { route: '/admin/team', sample: '/admin/team', access: 'team:manage' },
];

/** The first folder of a private area; any page under one of these must be in the list. */
export const PRIVATE_ROOTS = [
  'admin',
  'cart',
  'checkout',
  'orders',
  'account',
  'addresses',
] as const;
