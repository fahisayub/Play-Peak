'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import {
  hasAnalytics,
  pageViewed,
  startAnalytics,
  stopAnalytics,
  track,
} from '@/lib/analytics/analytics-runtime';
import { cleanPath } from '@/lib/analytics/clean-path';
import { enabledAnalytics } from '@/lib/analytics/registry';
import { eventsFor } from '@/lib/analytics/route-events';
import { CONSENT_CHANGED, readConsent } from '@/lib/consent';

const PROVIDERS = process.env.NEXT_PUBLIC_ANALYTICS_PROVIDERS ?? '';
const SETTINGS = {
  ga4MeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '',
  clarityProjectId: process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID ?? '',
};

/**
 * Starts the analytics tools only while the visitor has accepted (PRIV-1), and sends each page once with the
 * search words, age and record ids removed. Declining after accepting removes the tools' cookies and reloads.
 */
export function AnalyticsProvider() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const here = useRef({ path, search });
  here.current = { path, search };

  const lastSent = useRef('');

  /** The page the visitor is on, sent once: its address and the events the address stands for. */
  const sendPage = useRef(() => {
    const { path: current, search: query } = here.current;
    const key = `${current}?${query}`;
    if (lastSent.current === key) return;
    lastSent.current = key;
    pageViewed(current, cleanPath(query ? `${current}?${query}` : current));
    for (const event of eventsFor(current, new URLSearchParams(query))) track(event);
  });

  useEffect(() => {
    const apply = () => {
      if (readConsent() === 'accepted') {
        if (hasAnalytics()) return;
        startAnalytics(enabledAnalytics(PROVIDERS, SETTINGS));
        sendPage.current();
      } else if (hasAnalytics()) {
        stopAnalytics();
        window.location.reload();
      }
    };
    apply();
    window.addEventListener(CONSENT_CHANGED, apply);
    return () => window.removeEventListener(CONSENT_CHANGED, apply);
  }, []);

  useEffect(() => {
    if (hasAnalytics()) sendPage.current();
  }, [path, search]);

  return null;
}
