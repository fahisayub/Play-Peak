'use client';

import { useEffect } from 'react';
import { reportError } from '@/lib/error-reporting/report-error';

/** Sends the error an error page was given. The visitor sees nothing different. */
export function ReportOnError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    reportError(error);
  }, [error]);
  return null;
}
