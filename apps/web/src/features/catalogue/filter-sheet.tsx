'use client';

import { SlidersHorizontal } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

/**
 * The filters on a phone or tablet: a bottom sheet that slides up over a dim layer. The layer, the Escape
 * key and "Show results" close it, and so does choosing a filter (the address changes).
 */
export function FilterSheet({
  activeCount,
  children,
}: {
  activeCount: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => setOpen(false), [pathname, search]);

  return (
    <div className="lg:hidden">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="secondary" size="small">
            <SlidersHorizontal className="size-5" aria-hidden="true" />
            Filters{activeCount > 0 ? ` (${activeCount})` : ''}
          </Button>
        </DialogTrigger>
        <DialogContent
          ref={sheet}
          position="sheet"
          tabIndex={-1}
          // Focus the sheet itself, not the first field, so a phone keyboard does not pop up.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            sheet.current?.focus();
          }}
        >
          <DialogTitle>Filters</DialogTitle>
          <DialogDescription className="sr-only">
            Choose an age, players, category or price.
          </DialogDescription>
          <div className="mt-4">{children}</div>
          <DialogClose asChild>
            <Button type="button" variant="primary" className="mt-5 w-full">
              Show results
            </Button>
          </DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  );
}
