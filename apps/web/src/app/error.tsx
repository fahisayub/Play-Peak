'use client';

import Link from 'next/link';
import { ReportOnError } from '@/components/report-on-error';
import { Container } from '@/components/container';
import { SearchBox } from '@/components/search-box';
import { Button } from '@/components/ui/button';

/** The error page offers "Try again" (docs/SCREENS.md). The real error is never shown. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Container className="flex max-w-[560px] flex-col gap-6 py-16">
      <ReportOnError error={error} />
      <h1>Something went wrong</h1>
      <p>That did not work, and it was not your fault. Please try again.</p>
      <SearchBox />
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="primary" onClick={reset}>
          Try again
        </Button>
        <Button asChild>
          <Link href="/">Go to the home page</Link>
        </Button>
      </div>
    </Container>
  );
}
