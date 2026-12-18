import {
  ClipboardList,
  CreditCard,
  Package,
  Star,
  Tags,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { can, type Permission, type UserRole } from '@playpeak/shared';

export interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Who may open it. The page itself checks this too; the menu only hides what a person cannot open. */
  permission: Permission;
}

export const ADMIN_NAV: readonly AdminNavItem[] = [
  { href: '/admin/products', label: 'Products', icon: Package, permission: 'catalogue:manage' },
  { href: '/admin/categories', label: 'Categories', icon: Tags, permission: 'catalogue:manage' },
  { href: '/admin/orders', label: 'Orders', icon: ClipboardList, permission: 'orders:manage' },
  { href: '/admin/payments', label: 'Payments', icon: CreditCard, permission: 'payments:view' },
  { href: '/admin/reviews', label: 'Reviews', icon: Star, permission: 'reviews:moderate' },
  { href: '/admin/customers', label: 'Customers', icon: Users, permission: 'customers:view' },
  { href: '/admin/team', label: 'Team', icon: UserCog, permission: 'team:manage' },
];

/** The menu entries this role may open, in menu order. */
export const navFor = (role: UserRole): AdminNavItem[] =>
  ADMIN_NAV.filter((item) => can(role, item.permission));

export const isHere = (path: string, href: string): boolean =>
  path === href || path.startsWith(`${href}/`);
