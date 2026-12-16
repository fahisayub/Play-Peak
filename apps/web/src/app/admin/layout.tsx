import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { Container } from '@/components/container';
import { getServerSession } from '@/features/auth/server-session';
import { logInAddress } from '@/features/auth/safe-next';
import { AdminShell } from '@/features/admin/admin-shell';
import { privatePageMetadata } from '@/lib/seo/page-metadata';

export const metadata = privatePageMetadata('Admin');

/**
 * Every admin page passes through here. A visitor goes to log in; a shopper is told they cannot open it. This is
 * a convenience: the API refuses a shopper on every admin endpoint anyway (ARCHITECTURE.md section 5).
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getServerSession();
  if (!user) redirect(logInAddress('/admin/products'));
  if (user.role !== 'admin') {
    return (
      <Container className="py-12">
        <h1 className="mb-3">You can&apos;t open this page</h1>
        <p>This part of the site is for the shop&apos;s admin only.</p>
      </Container>
    );
  }
  return <AdminShell>{children}</AdminShell>;
}
