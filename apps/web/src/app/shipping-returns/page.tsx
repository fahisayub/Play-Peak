import type { Metadata } from 'next';
import { InfoPage } from '@/features/info/info-page';
import { pageMetadata } from '@/lib/seo/page-metadata';

export const metadata: Metadata = pageMetadata({
  title: 'Shipping and returns',
  description:
    'This demo shop ships nothing; real shipping and returns terms come before any sale.',
  path: '/shipping-returns',
});

export default function Page() {
  return (
    <InfoPage title="Shipping and returns">
      <p>
        This version of Play Peak ships nothing, so there is nothing to return. Shipping charges,
        delivery times and returns will be set out here before real sales.
      </p>
    </InfoPage>
  );
}
