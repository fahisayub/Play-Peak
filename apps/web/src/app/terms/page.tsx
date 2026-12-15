import type { Metadata } from 'next';
import { InfoPage } from '@/features/info/info-page';
import { pageMetadata } from '@/lib/seo/page-metadata';

export const metadata: Metadata = pageMetadata({
  title: 'Terms',
  description: 'The terms for using this demo shop: accounts, prices, cancelling and reviews.',
  path: '/terms',
});

export default function TermsPage() {
  return (
    <InfoPage title="Terms">
      <p className="text-ink-soft">
        <em>Draft. Have a professional check it before real sales.</em>
      </p>
      <ul>
        <li>This is a demo shop. Orders are not charged, shipped or binding.</li>
        <li>Accounts are for adults aged 18 or over.</li>
        <li>Prices are in Indian rupees. The price at the moment you order is the one recorded.</li>
        <li>You can cancel an order while it is still &ldquo;Placed&rdquo;.</li>
        <li>
          You can review something once it has been delivered to you. We check reviews before they
          appear. We never change your words, and never refuse a review for a low rating. We do
          refuse abuse, personal details, adverts and reviews about something else.
        </li>
        <li>
          Product names, pictures and marks belong to their owners. Play Peak is not affiliated with
          or approved by them.
        </li>
        <li>
          Always follow the age advice and warnings on the box. An adult should check toys before
          use.
        </li>
      </ul>
    </InfoPage>
  );
}
