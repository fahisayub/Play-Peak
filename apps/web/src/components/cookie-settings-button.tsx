'use client';

import { reopenConsent } from '@/lib/consent';

/** Opens the consent banner again (PRIV-1). */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" onClick={reopenConsent} className={className}>
      Cookie settings
    </button>
  );
}
