import type { ApiSettings } from '../../config/settings';
import { withCache } from './geocoder.cache';
import type { Geocoder } from './geocoder.port';
import { createFakeGeocoder } from './providers/fake/fake.geocoder';
import { createNominatimGeocoder } from './providers/nominatim/nominatim.geocoder';

/**
 * The map service is chosen by `GEOCODING_PROVIDER`. The fake invents addresses, so production refuses it,
 * the same way it refuses the test payment.
 */
export function chooseGeocoder(settings: ApiSettings): Geocoder {
  if (settings.GEOCODING_PROVIDER === 'fake') {
    if (settings.NODE_ENV === 'production') {
      throw new Error('GEOCODING_PROVIDER=fake is not allowed in production (SETUP.md).');
    }
    return createFakeGeocoder();
  }
  const site = new URL(settings.BETTER_AUTH_URL).origin;
  return withCache(createNominatimGeocoder({ userAgent: `PlayPeak/1.0 (+${site})` }));
}
