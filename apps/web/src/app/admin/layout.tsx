import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { isStaff } from '@playpeak/shared';
import { AdminShell } from '@/features/admin/admin-shell';
import { getServerSession } from '@/features/auth/server-session';
import { privatePageMetadata } from '@/lib/seo/page-metadata';

export const metadata = privatePageMetadata('Admin');

/**
 * The frame of every admin page: the sidebar for staff, the not-found page for a signed-in person who is not staff.
 * A visitor is passed through so that the page itself can send them to log in and back to its own address, which a
 * layout cannot know. A layout does not protect the pages under it on its own, so every page checks its permission
 * too, and a test fails if one does not (docs/specs/001).
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getServerSession();
  if (!user) return children;
  if (!isStaff(user.role)) notFound();
  return <AdminShell role={user.role}>{children}</AdminShell>;
}
