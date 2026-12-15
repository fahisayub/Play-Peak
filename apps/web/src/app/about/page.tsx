import type { Metadata } from 'next';
import { InfoPage } from '@/features/info/info-page';
import { pageMetadata } from '@/lib/seo/page-metadata';

export const metadata: Metadata = pageMetadata({
  title: 'About Play Peak',
  description: 'How Play Peak groups toys and games into four stages by age.',
  path: '/about',
});

export default function Page() {
  return (
    <InfoPage title="About Play Peak">
      <p>
        It is hard to tell from a box whether a game suits your child, your family and the time you
        have. Play Peak puts those answers first: the age on the box, how many can play, how long it
        takes and whether there are small parts.
      </p>
      <p>
        We group things into four stages, like a climb: Base Camp from 3, Trail from 5, Ridge from 8
        and Summit from 12. If a maker says 6+, we file it under Ridge. We would rather be careful
        than early.
      </p>
      <p>This is a demo shop. Nothing is charged or shipped.</p>
    </InfoPage>
  );
}
