'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { UserRole } from '@playpeak/shared';
import { cn } from '@/lib/utils';
import { isHere, navFor } from './admin-nav';

/** The admin links for one role, with the page you are on marked. Used by the sidebar and the phone menu. */
export function AdminNavLinks({ role, onNavigate }: { role: UserRole; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin">
      <ul className="flex flex-col gap-1">
        {navFor(role).map(({ href, label, icon: Icon }) => {
          const here = isHere(path, href);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={here ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-field px-3 font-semibold no-underline',
                  here
                    ? 'bg-yellow-tint text-ink'
                    : 'text-ink-soft hover:bg-paper-2 hover:text-ink',
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
