import type { ApiSettings } from '../../config/settings';
import type { Logger } from '../logging/logger.port';
import { withCache } from './geocoder.cache';
import { withFallback, type NamedGeocoder } from './geocoder.fallback';
import type { Geocoder } from './geocoder.port';
import { createFakeGeocoder } from './providers/fake/fake.geocoder';
import { createLocationIqGeocoder } from './providers/locationiq/locationiq.geocoder';
import { createNominatimGeocoder } from './providers/nominatim/nominatim.geocoder';

type ProviderName = ApiSettings['GEOCODING_PROVIDERS'][number];

/** One line per provider, as with payments and the AI summary. A new service is a new line and a new folder. */
function build(name: ProviderName, settings: ApiSettings): Geocoder {
  switch (name) {
    case 'fake':
      return createFakeGeocoder();
    case 'locationiq':
      // The settings check has already made sure the key is there.
      return createLocationIqGeocoder({ apiKey: settings.LOCATIONIQ_API_KEY ?? '' });
    case 'nominatim': {
      const site = new URL(settings.BETTER_AUTH_URL).origin;
      return createNominatimGeocoder({ userAgent: `PlayPeak/1.0 (+${site})` });
    }
  }
}

/**
 * The map services are chosen by `GEOCODING_PROVIDERS`, tried in the order listed. The fake invents addresses, so
 * production refuses it, the same way it refuses the test payment.
 */
export function chooseGeocoder(settings: ApiSettings, logger: Logger): Geocoder {
  const names = settings.GEOCODING_PROVIDERS;
  if (names.includes('fake')) {
    if (settings.NODE_ENV === 'production') {
      throw new Error('GEOCODING_PROVIDERS may not include fake in production (docs/SETUP.md).');
    }
    return createFakeGeocoder();
  }
  const services: NamedGeocoder[] = names.map((name) => ({
    name,
    geocoder: build(name, settings),
  }));
  return withCache(withFallback(services, logger));
}
