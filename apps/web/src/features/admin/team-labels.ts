import type { UserRole } from '@playpeak/shared';
import type { RoleChange } from './admin-types';

export const ROLE_LABEL: Record<UserRole, string> = {
  shopper: 'Shopper',
  manager: 'Manager',
  admin: 'Admin',
};

export const ROLE_HELP: Record<'manager' | 'admin', string> = {
  manager: 'Runs the shop: products, orders, reviews, and sees customers.',
  admin: 'Everything a manager does, plus disabling customers and managing the team.',
};

export const STAFF_OPTIONS = (['manager', 'admin'] as const).map((value) => ({
  value,
  label: ROLE_LABEL[value],
}));

/** One change as a sentence: "Asha made Ravi a manager." */
export function describeChange(change: RoleChange): string {
  const who = change.actor?.name ?? 'The command';
  const target = change.target.name;
  if (change.to === 'shopper') return `${who} removed ${target} from the team.`;
  const article = change.to === 'admin' ? 'an' : 'a';
  return `${who} made ${target} ${article} ${change.to}.`;
}
