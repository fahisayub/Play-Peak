'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/reviews', label: 'Reviews' },
];

/** The five admin areas. The one you are in is marked, and the row scrolls on a phone. */
export function AdminTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="mb-6 -mx-4 overflow-x-auto px-4">
      <ul className="flex gap-1 border-b border-rule">
        {TABS.map((tab) => {
          const here = path === tab.href || path.startsWith(`${tab.href}/`);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={here ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center whitespace-nowrap border-b-[3px] px-4 font-semibold no-underline',
                  here ? 'border-ink text-ink' : 'border-transparent text-ink-soft hover:text-ink',
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
