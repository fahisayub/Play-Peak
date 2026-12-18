import Link from 'next/link';
import type { ReactNode } from 'react';
import type { UserRole } from '@playpeak/shared';
import { Container } from '@/components/container';
import { AdminMobileMenu, AdminSidebar } from './admin-sidebar';

/**
 * The frame of every admin page: a yellow band so it never looks like the store, then a sidebar of the pages this
 * person may open beside the page itself (docs/SCREENS.md section 7). Below a desktop the sidebar becomes a menu button.
 */
export function AdminShell({ role, children }: { role: UserRole; children: ReactNode }) {
  return (
    <>
      <div className="border-b border-ink bg-primary">
        <Container className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
          <p className="text-[0.9375rem]">
            <strong>Admin.</strong> You are managing the shop. Shoppers can&apos;t see these pages.
          </p>
          <Link href="/" className="min-h-11 content-center font-semibold text-ink">
            View store
          </Link>
        </Container>
      </div>
      <Container className="py-6 md:py-8">
        <AdminMobileMenu role={role} />
        <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
          <AdminSidebar role={role} />
          <div className="min-w-0">{children}</div>
        </div>
      </Container>
    </>
  );
}
