'use client';

import { ReportOnError } from '@/components/report-on-error';
import './globals.css';

/** Last resort when even the layout fails. It uses the same tokens and no other component. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en-IN">
      <body className="grid min-h-dvh place-items-center p-6">
        <ReportOnError error={error} />
        <div className="max-w-[480px]">
          <h1>Something went wrong</h1>
          <p className="mt-4">Please try again in a moment.</p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 min-h-[3.25rem] rounded-control border-[1.5px] border-yellow bg-yellow px-[22px] font-semibold text-ink shadow-[var(--shadow-press-primary)]"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
