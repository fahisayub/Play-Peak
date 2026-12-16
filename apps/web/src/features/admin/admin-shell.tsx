import Link from 'next/link';
import type { ReactNode } from 'react';
import { Container } from '@/components/container';
import { AdminTabs } from './admin-tabs';

/**
 * The frame of every admin page: a yellow band so it never looks like the store, and the tabs
 * (SCREENS.md section 7).
 */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="border-b border-ink bg-primary">
        <Container className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
          <p className="text-[15px]">
            <strong>Admin.</strong> You are managing the shop. Shoppers can&apos;t see these pages.
          </p>
          <Link href="/" className="min-h-11 content-center font-semibold text-ink">
            View store
          </Link>
        </Container>
      </div>
      <Container className="py-6 md:py-8">
        <AdminTabs />
        {children}
      </Container>
    </>
  );
}
