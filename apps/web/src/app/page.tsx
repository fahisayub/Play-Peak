import { Container } from '@/components/container';

/** A holding page until the home screen is built in Phase 3. */
export default function HomePage() {
  return (
    <Container className="py-16">
      <h1>Every age has a new peak</h1>
      <p className="mt-4 max-w-[60ch]">
        Play Peak is a demo shop for toys, puzzles and games. Choose by your child&apos;s age and by
        how many are playing. The shelves are being set up.
      </p>
    </Container>
  );
}
