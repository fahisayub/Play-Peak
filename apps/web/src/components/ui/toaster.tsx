'use client';

import { Toaster as Sonner } from 'sonner';

/** Success feedback: slides up from the bottom and leaves after 2.2 seconds (docs/DESIGN.md section 7). */
export function Toaster() {
  return (
    <Sonner
      position="bottom-center"
      duration={2200}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex items-center gap-2 rounded-[var(--radius-pill)] bg-ink px-5 py-3 text-paper shadow-card text-[0.9375rem]',
        },
      }}
    />
  );
}
