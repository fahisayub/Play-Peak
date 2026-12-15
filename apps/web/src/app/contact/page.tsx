import type { Metadata } from 'next';
import { BUSINESS } from '@/features/info/business-details';
import { Detail, InfoPage } from '@/features/info/info-page';
import { pageMetadata } from '@/lib/seo/page-metadata';

export const metadata: Metadata = pageMetadata({
  title: 'Contact',
  description: 'How to reach Play Peak with a question or a complaint.',
  path: '/contact',
});

export default function ContactPage() {
  return (
    <InfoPage title="Contact">
      <p>
        <strong>Questions?</strong> Write to <Detail value={BUSINESS.contactEmail} />. We reply
        within <Detail value={BUSINESS.replyDays} /> days.
      </p>
      <p>
        <strong>Complaints:</strong> <Detail value={BUSINESS.grievanceOfficer} />,{' '}
        <Detail value={BUSINESS.contactEmail} />.
      </p>
      <p>
        There is no password reset in this version. If you cannot sign in, write to us and we will
        help.
      </p>
    </InfoPage>
  );
}
