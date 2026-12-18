import { describe, expect, it } from 'vitest';
import { ADMIN_NAV, isHere, navFor } from './admin-nav';
import { describeChange } from './team-labels';
import { accountLinks } from '../auth/account-links';

describe('the admin menu', () => {
  it('shows an admin every page, a manager all but Team, and a shopper nothing', () => {
    expect(navFor('admin').map((item) => item.label)).toEqual(ADMIN_NAV.map((item) => item.label));
    expect(navFor('manager').map((item) => item.label)).toEqual([
      'Products',
      'Categories',
      'Orders',
      'Payments',
      'Reviews',
      'Customers',
    ]);
    expect(navFor('shopper')).toEqual([]);
  });

  it('marks a page and the pages under it as the current one', () => {
    expect(isHere('/admin/products/new', '/admin/products')).toBe(true);
    expect(isHere('/admin/products', '/admin/products')).toBe(true);
    expect(isHere('/admin/productsx', '/admin/products')).toBe(false);
  });

  it('offers the Admin link in the account menu to staff only', () => {
    const labels = (role: Parameters<typeof accountLinks>[0]) =>
      accountLinks(role).map((link) => link.label);
    expect(labels('shopper')).not.toContain('Admin');
    expect(labels('manager')).toContain('Admin');
    expect(labels('admin')).toContain('Admin');
  });
});

describe('role changes in words', () => {
  const base = { id: '1', via: 'screen' as const, at: '2026-12-16T05:00:00Z' };
  it('says who made whom what', () => {
    expect(
      describeChange({
        ...base,
        actor: { id: 'a', name: 'Asha' },
        target: { id: 'b', name: 'Ravi' },
        from: 'shopper',
        to: 'manager',
      }),
    ).toBe('Asha made Ravi a manager.');
    expect(
      describeChange({
        ...base,
        actor: { id: 'a', name: 'Asha' },
        target: { id: 'b', name: 'Ravi' },
        from: 'manager',
        to: 'admin',
      }),
    ).toBe('Asha made Ravi an admin.');
  });

  it('says removed for a return to shopper, and names the command when nobody acted', () => {
    expect(
      describeChange({
        ...base,
        actor: null,
        via: 'command',
        target: { id: 'b', name: 'Ravi' },
        from: 'admin',
        to: 'shopper',
      }),
    ).toBe('The command removed Ravi from the team.');
  });
});
