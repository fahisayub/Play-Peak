'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CONSENT_REOPEN, readConsent, saveConsent, type ConsentChoice } from '@/lib/consent';
import { Button } from '@/components/ui/button';

/**
 * While the banner is open the page carries `data-consent-open`, so the other pinned bar (the phone "Add to cart")
 * steps aside: one pinned thing at a time (docs/DESIGN.md section 4, rule 11).
 */
function useConsentOpenFlag(open: boolean): void {
  useEffect(() => {
    if (!open) return;
    document.documentElement.dataset.consentOpen = '';
    return () => {
      delete document.documentElement.dataset.consentOpen;
    };
  }, [open]);
}

/**
 * Small bar at the bottom until the visitor answers (PRIV-1). Accept and Decline look the same.
 * It does not block shopping. `AnalyticsProvider` reads the saved answer. On a screen under 600px tall (a phone on
 * its side, an old small phone, a very zoomed page) it sits in the page instead of floating over it.
 */
export function ConsentBanner() {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useConsentOpenFlag(open);

  useEffect(() => {
    setOpen(readConsent() === null);
    const reopen = () => {
      setLeaving(false);
      setOpen(true);
    };
    window.addEventListener(CONSENT_REOPEN, reopen);
    return () => window.removeEventListener(CONSENT_REOPEN, reopen);
  }, []);

  if (!open) return null;

  const answer = (choice: ConsentChoice) => {
    saveConsent(choice);
    setLeaving(true);
    window.setTimeout(() => setOpen(false), 200);
  };

  return (
    <section
      id="consent"
      aria-label="Cookies"
      className={`animate-banner-in fixed inset-x-4 bottom-4 z-30 mx-auto [@media(max-height:37.5rem)]:static [@media(max-height:37.5rem)]:mb-4 flex max-w-[760px] flex-wrap items-center gap-x-4 gap-y-2 rounded-control border-[1.5px] border-ink bg-card px-4 py-2.5 transition-[opacity,transform] duration-[var(--duration-base)] ${leaving ? 'translate-y-6 opacity-0' : ''}`}
    >
      <p className="min-w-[220px] flex-1 text-[0.9375rem] leading-snug">
        We&apos;d like to use Google Analytics and Microsoft Clarity to see how the shop is used.
        The shop works either way. <Link href="/privacy">Privacy</Link>
      </p>
      <div className="flex gap-2">
        <Button type="button" size="small" onClick={() => answer('accepted')}>
          Accept
        </Button>
        <Button type="button" size="small" onClick={() => answer('declined')}>
          Decline
        </Button>
      </div>
    </section>
  );
}
