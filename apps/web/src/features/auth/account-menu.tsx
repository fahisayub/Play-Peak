'use client';

import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { LogOutButton } from './log-out-button';
import { accountLinks } from './account-links';
import { useSession } from './use-session';

/** "Log in" for a visitor, a small menu for a signed-in person. Waits for the check without shifting the header. */
export function AccountMenu() {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return;
      if (event instanceof MouseEvent && root.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('keydown', close);
    document.addEventListener('mousedown', close);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('mousedown', close);
    };
  }, [open]);

  if (session.status === 'loading') return <Skeleton className="h-11 w-24" />;
  if (session.status === 'signed-out') {
    return (
      <Button asChild variant="ghost" size="small">
        <Link href="/log-in">Log in</Link>
      </Button>
    );
  }

  const firstName = session.user.name.split(' ')[0] ?? 'Account';
  return (
    <div ref={root} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="small"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((value) => !value)}
      >
        {firstName}
        <ChevronDown className="size-4" aria-hidden="true" />
      </Button>
      {open ? (
        <div className="absolute right-0 top-full z-20 mt-1 flex w-56 flex-col rounded-control border border-rule bg-card p-2 shadow-card">
          <p className="truncate px-3 py-2 text-[0.9375rem] text-ink-soft">{session.user.email}</p>
          {accountLinks(session.user.role).map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center rounded-field px-3 text-ink no-underline hover:bg-paper-2"
            >
              {link.label}
            </Link>
          ))}
          <LogOutButton className="justify-start" />
        </div>
      ) : null}
    </div>
  );
}
