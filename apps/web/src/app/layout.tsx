import type { Metadata, Viewport } from 'next';
import { Baloo_2, Figtree } from 'next/font/google';
import { Suspense, type ReactNode } from 'react';
import { AnalyticsProvider } from '@/components/analytics-provider';
import { ConsentBanner } from '@/components/consent-banner';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { Toaster } from '@/components/ui/toaster';
import './globals.css';

const baloo = Baloo_2({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-baloo',
  display: 'swap',
});
const figtree = Figtree({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-figtree',
  display: 'swap',
});

const SITE_URL = process.env.SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Play Peak', template: '%s | Play Peak' },
  description: 'Toys, puzzles and games, chosen by your child’s age and by how many are playing.',
  // The demo is kept out of search results until the shop goes live (SETUP.md, SITE_INDEXABLE).
  robots:
    process.env.SITE_INDEXABLE === 'true'
      ? { index: true, follow: true }
      : { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className={`${baloo.variable} ${figtree.variable}`}>
      <body className="flex min-h-dvh flex-col has-[#consent]:pb-32">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-field focus:bg-card focus:p-3"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <ConsentBanner />
        <Suspense fallback={null}>
          <AnalyticsProvider />
        </Suspense>
        <Toaster />
      </body>
    </html>
  );
}
