import Link from 'next/link';
import { Container } from '@/components/container';
import { SearchBox } from '@/components/search-box';
import { Button } from '@/components/ui/button';

/** Plain message, a search box and a link home (docs/SCREENS.md, Not found and error). */
export default function NotFound() {
  return (
    <Container className="flex max-w-[560px] flex-col gap-6 py-16">
      <h1>We couldn&apos;t find that page</h1>
      <p>
        It may have moved, or the address may have a typo. Try a search, or start from the home
        page.
      </p>
      <SearchBox />
      <div>
        <Button asChild variant="primary">
          <Link href="/">Go to the home page</Link>
        </Button>
      </div>
    </Container>
  );
}
