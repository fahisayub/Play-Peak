export type ConsentChoice = 'accepted' | 'declined';

const KEY = 'pp-consent';
export const CONSENT_CHANGED = 'pp:consent-changed';
export const CONSENT_REOPEN = 'pp:consent-reopen';

/** The visitor's answer about analytics, or `null` until they answer. Stored only on their device. */
export function readConsent(): ConsentChoice | null {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === 'accepted' || value === 'declined' ? value : null;
  } catch {
    return null;
  }
}

export function saveConsent(choice: ConsentChoice): void {
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    // Private mode: the choice lasts for this page only, and the banner will ask again next time.
  }
  window.dispatchEvent(new Event(CONSENT_CHANGED));
}

/** "Cookie settings" in the footer asks the banner to open again. */
export function reopenConsent(): void {
  window.dispatchEvent(new Event(CONSENT_REOPEN));
}
