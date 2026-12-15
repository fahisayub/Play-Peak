import type { Identity } from './session-types';

export interface AccountLink {
  href: string;
  label: string;
}

/** The pages in the account menu. Each phase that builds a page adds its link here (Account in Phase 5, Admin in Phase 5). */
export function accountLinks(_role: Identity['role']): AccountLink[] {
  return [
    { href: '/orders', label: 'My orders' },
    { href: '/addresses', label: 'Addresses' },
  ];
}
