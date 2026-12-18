/**
 * Who may do what, in one place (docs/specs/001). The API and the web app both ask `can(role, permission)`;
 * nothing else compares a role name, so a new role is a change to this file only.
 */
export const USER_ROLES = ['shopper', 'manager', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Roles that open the admin area. A shopper is not staff. */
export const STAFF_ROLES = ['manager', 'admin'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const PERMISSIONS = [
  'catalogue:manage',
  'orders:manage',
  'reviews:moderate',
  'customers:view',
  'customers:disable',
  'team:manage',
  'payments:view',
  'payments:refund',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const GRANTS: Record<UserRole, readonly Permission[]> = {
  shopper: [],
  manager: [
    'catalogue:manage',
    'orders:manage',
    'reviews:moderate',
    'customers:view',
    // Managers can see every payment; only admins move money (spec 007, Q120).
    'payments:view',
  ],
  admin: PERMISSIONS,
};

export function can(role: UserRole, permission: Permission): boolean {
  return GRANTS[role].includes(permission);
}

/** True for anyone with a staff role, who gets the admin area. */
export function isStaff(role: UserRole): boolean {
  return (STAFF_ROLES as readonly string[]).includes(role);
}

/** Reads a role from stored text, treating anything unknown as the least powerful role. */
export function toRole(value: unknown): UserRole {
  return (USER_ROLES as readonly string[]).includes(value as string)
    ? (value as UserRole)
    : 'shopper';
}
