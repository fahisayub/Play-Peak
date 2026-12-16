'use client';

import { Menu, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { UserRole } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { AdminNavLinks } from './admin-nav-links';
import { isHere, navFor } from './admin-nav';

/** On a desktop the links sit in a column beside the page and stay in view while the page scrolls. */
export function AdminSidebar({ role }: { role: UserRole }) {
  return (
    <aside className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
      <AdminNavLinks role={role} />
    </aside>
  );
}

/** Below a desktop the same links open from a button, in a panel that slides in from the left. */
export function AdminMobileMenu({ role }: { role: UserRole }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  const here = navFor(role).find((item) => isHere(path, item.href));
  return (
    <div className="mb-6 flex items-center gap-3 lg:hidden">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="secondary" size="small">
            <Menu className="size-5" aria-hidden="true" />
            Admin menu
          </Button>
        </DialogTrigger>
        <DialogContent position="drawer" aria-describedby={undefined}>
          <div className="mb-4 flex items-center justify-between">
            <DialogTitle>Admin</DialogTitle>
            <DialogClose asChild>
              <Button type="button" variant="secondary" size="small">
                <X className="size-5" aria-hidden="true" />
                Close
              </Button>
            </DialogClose>
          </div>
          <AdminNavLinks role={role} onNavigate={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
      {here ? <span className="font-semibold">{here.label}</span> : null}
    </div>
  );
}
