import type { Identity } from './session-types';

export interface AccountLink {
  href: string;
  label: string;
}

/** The pages in the account menu. Admins also get the way into the admin screens. */
export function accountLinks(role: Identity['role']): AccountLink[] {
  const links = [
    { href: '/orders', label: 'My orders' },
    { href: '/addresses', label: 'Addresses' },
    { href: '/account', label: 'Account' },
  ];
  return role === 'admin' ? [...links, { href: '/admin', label: 'Admin' }] : links;
}
