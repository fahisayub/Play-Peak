import { describe, expect, it } from 'vitest';
import { PERMISSIONS, STAFF_ROLES, USER_ROLES, can, isStaff, toRole } from './permissions';

describe('permissions', () => {
  it('gives a shopper nothing, a manager the shop work, and an admin everything', () => {
    expect(PERMISSIONS.filter((p) => can('shopper', p))).toEqual([]);
    expect(PERMISSIONS.filter((p) => can('manager', p))).toEqual([
      'catalogue:manage',
      'orders:manage',
      'reviews:moderate',
      'customers:view',
      'payments:view',
    ]);
    expect(PERMISSIONS.filter((p) => can('admin', p))).toEqual([...PERMISSIONS]);
  });

  it('keeps disabling customers and the team for admins only', () => {
    expect(can('manager', 'customers:disable')).toBe(false);
    expect(can('manager', 'team:manage')).toBe(false);
  });

  it('lets managers see payments but only admins move money', () => {
    expect(can('manager', 'payments:view')).toBe(true);
    expect(can('manager', 'payments:refund')).toBe(false);
    expect(can('admin', 'payments:refund')).toBe(true);
    expect(can('shopper', 'payments:view')).toBe(false);
  });

  it('knows who is staff and treats an unknown stored role as a shopper', () => {
    expect(USER_ROLES.filter(isStaff)).toEqual([...STAFF_ROLES]);
    expect(toRole('admin')).toBe('admin');
    expect(toRole('superuser')).toBe('shopper');
    expect(toRole(undefined)).toBe('shopper');
  });
});
