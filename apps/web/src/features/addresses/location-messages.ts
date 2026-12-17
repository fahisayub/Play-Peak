import type { LocatedAddress } from '@playpeak/shared';
import type { LocationFailure } from './device-location';

const TYPE_INSTEAD = 'You can type your city and PIN code instead.';

export const FAILURE_MESSAGE: Record<LocationFailure, string> = {
  unsupported: `This browser cannot share its location. ${TYPE_INSTEAD}`,
  denied: `Location is blocked for this site. You can allow it in your browser's site settings and try again. ${TYPE_INSTEAD}`,
  unavailable: `We could not find where you are. Try again, or type your city and PIN code.`,
  timeout: `Finding your location took too long. Try again, or type your city and PIN code.`,
};

const LABEL = { city: 'city', state: 'state', pin: 'PIN code' } as const;
const FIELDS = ['city', 'state', 'pin'] as const;

/** What was filled in, and, if the map left something out, which part the person still has to type. */
export function foundMessage(found: LocatedAddress): string {
  const filled = FIELDS.filter((field) => found[field]);
  const missing = FIELDS.filter((field) => !found[field]).map((field) => LABEL[field]);
  const shown = `${[found.city, found.state].filter(Boolean).join(', ')} ${found.pin ?? ''}`.trim();
  if (missing.length === 0) return `Filled in ${shown}. Please check them before saving.`;
  const one = missing.length === 1;
  return `Filled in ${shown || filled.join(', ')}. We could not find the ${missing.join(' or the ')}. Please type ${one ? 'it' : 'them'}.`;
}
