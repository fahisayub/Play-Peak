'use client';

import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { accountLinks } from '@/features/auth/account-links';
import { LogOutButton } from '@/features/auth/log-out-button';
import { useSession } from '@/features/auth/use-session';

const linkClass =
  'flex min-h-11 items-center rounded-field px-3 text-ink no-underline hover:bg-paper-2';

/** The menu for phones and tablets. Escape closes it, and following a link closes it. */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const session = useSession();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const close = () => setOpen(false);
  return (
    <div className="lg:hidden">
      <Button
        type="button"
        variant="ghost"
        size="small"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? 'Close menu' : 'Open menu'}
        onClick={() => setOpen((value) => !value)}
        className="px-3"
      >
        {open ? (
          <X className="size-6" aria-hidden="true" />
        ) : (
          <Menu className="size-6" aria-hidden="true" />
        )}
      </Button>
      {open ? (
        <nav
          id="mobile-menu"
          aria-label="Menu"
          className="absolute inset-x-0 top-full z-20 border-b border-rule bg-paper px-4 pb-4 shadow-card"
        >
          <Link href="/products" onClick={close} className={linkClass}>
            Shop
          </Link>
          <Link href="/about" onClick={close} className={linkClass}>
            About
          </Link>
          {session.status === 'signed-out' ? (
            <>
              <Link href="/log-in" onClick={close} className={linkClass}>
                Log in
              </Link>
              <Link href="/sign-up" onClick={close} className={linkClass}>
                Create account
              </Link>
            </>
          ) : null}
          {session.status === 'signed-in'
            ? accountLinks(session.user.role).map((link) => (
                <Link key={link.href} href={link.href} onClick={close} className={linkClass}>
                  {link.label}
                </Link>
              ))
            : null}
          {session.status === 'signed-in' ? (
            <LogOutButton className="mt-1 w-full justify-start" />
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
