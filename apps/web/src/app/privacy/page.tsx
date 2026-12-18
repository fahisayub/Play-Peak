import type { Metadata } from 'next';
import { BUSINESS } from '@/features/info/business-details';
import { Detail, InfoPage } from '@/features/info/info-page';
import { pageMetadata } from '@/lib/seo/page-metadata';

export const metadata: Metadata = pageMetadata({
  title: 'Privacy',
  description: 'What Play Peak keeps about you, why, and how to change your analytics choice.',
  path: '/privacy',
});

const KEPT = [
  ['Name, email, password (stored scrambled)', 'To sign you in', 'Removed'],
  ['Addresses and phone numbers', 'Delivery', 'Removed'],
  ['Cart', 'Shopping', 'Removed'],
  [
    'The gift message you write at checkout (up to 150 characters), if you choose gift wrap. It is kept with the order and shown to you and to the people who pack it',
    'To write on the card in your parcel',
    'Kept with the order',
  ],
  ['Orders and payment records, with the address used', 'A record of the sale', 'Kept'],
  [
    'Reviews you write (stars, words, first name). Published ones are public',
    'To help other parents',
    'Removed',
  ],
  [
    "Published review text and stars, without your name, sent to Google's Gemini service",
    'To write the "Customers say" summary, which says it is AI-generated',
    'Not kept by us; the summary goes when too few reviews remain',
  ],
];

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy">
      <p className="text-ink-soft">
        <em>Draft. Have a professional check it before real sales.</em>
      </p>
      <p>
        <strong>Who we are:</strong> <Detail value={BUSINESS.nameAndAddress} />.
      </p>
      <h2>What we keep</h2>
      <div className="overflow-x-auto rounded-card border border-rule bg-card px-4">
        <table className="w-full min-w-[520px] border-collapse text-left">
          <thead>
            <tr className="border-b border-rule">
              <th scope="col" className="py-2 pr-4 font-semibold">
                What
              </th>
              <th scope="col" className="py-2 pr-4 font-semibold">
                Why
              </th>
              <th scope="col" className="py-2 font-semibold">
                When you close your account
              </th>
            </tr>
          </thead>
          <tbody>
            {KEPT.map(([what, why, then]) => (
              <tr key={what} className="border-b border-rule align-top">
                <td className="py-2 pr-4">{what}</td>
                <td className="py-2 pr-4">{why}</td>
                <td className="py-2">{then}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>We never ask for your child&apos;s name or birthday, and we never receive card details.</p>
      <h2>Paying</h2>
      <p>
        Payments are taken by Razorpay, in a window of theirs. To save you typing, we pass Razorpay
        the name and phone number from your address, your email, and the amount. Your card, UPI and
        bank details go to Razorpay and never reach us. We keep only whether the payment worked, how
        you paid (for example UPI or card), the amount and Razorpay&rsquo;s reference for it, so we
        can show your order and return your money if an order is cancelled.
      </p>
      <h2>Use my location</h2>
      <p>
        On the address form, &ldquo;Use my location&rdquo; fills in your city, state and PIN code.
        Your browser asks you first, and nothing is read until you press the button. If you agree,
        your position, rounded to about 11 metres, goes to our server, which asks LocationIQ, and if
        that cannot answer, OpenStreetMap&rsquo;s Nominatim service, which city, state and PIN code
        it is in. They see the rounded position from our server, not your name or account. We do not
        save your position or write it in our logs. You can always type the address instead.
      </p>
      <h2>Analytics, only if you accept</h2>
      <p>
        Google Analytics counts visits and shopping steps. Microsoft Clarity records clicks and
        scrolling on shopping pages, including the filters chosen. Neither gets your name, email,
        phone or address from us. Clarity is off on sign-in, checkout, account and order pages. To
        change your choice, use &ldquo;Cookie settings&rdquo; at the bottom of any page.
      </p>
      <h2>Error reports</h2>
      <p>If something breaks, a report goes to Sentry without your name, email or address.</p>
      <h2>Your rights</h2>
      <p>
        Ask to see, correct or erase your information at <Detail value={BUSINESS.contactEmail} />.
        We answer within <Detail value={BUSINESS.replyDays} /> days.
      </p>
    </InfoPage>
  );
}
